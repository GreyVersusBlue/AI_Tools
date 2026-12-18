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

     CcData.ARTICLES     7 records, { n, title, plain }: Articles I to VII in
                         order, one or two sentences each (WH10, AI-429).
     CcData.BRANCHES     3 records, { id, name, who, does }: legislative,
                         executive, judicial.
     CcData.CHECKS       15 records, { id, from, to, text }: one check one
                         branch has on another; from and to are branch ids and
                         never equal. The three-branches board draws each as
                         an arrow.
     CcData.BRANCH_SCENARIOS  15 records, { id, text, answer, why }: answer is
                         a branch id.
     CcData.POWER_KINDS  3 records, { id, name, means }: delegated, reserved,
                         concurrent.
     CcData.POWER_SCENARIOS   15 records, { id, text, answer, why }: answer is
                         a power kind id.
     CcData.CASES        20 records, { id, name, year, vote, clause, question, ruling,
                         scenario } in year order (WH11, AI-430): landmark Supreme
                         Court cases, 1803 to 1989. clause names the article or
                         amendment the case turns on; a decision the Court or the
                         Constitution later overturned says so in one plain clause
                         of its ruling (Dred Scott, Plessy, Korematsu). The scenario
                         describes the facts without naming the case. No case still
                         argued in politics is the point of a scenario, no justice is
                         named, and no dissent is quoted.
     The WH10 content follows the same rules as SCENARIOS: plain statements of
     what the text of the Constitution says and how the process works, no
     court case, no question courts or voters are still arguing over, no
     person who holds an office today. A second model (Opus) read every item
     against the National Archives text before it shipped (HISTORY.md, AI-429).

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

  /* ---- How the Constitution works (WH10, AI-429, 2026-12-18) ---- */
  var ARTICLES = [
    { n: 1, title: 'The Legislative Branch', plain: 'Congress, made of the House and the Senate, makes the nation’s laws. It also collects taxes, pays the government’s bills and has the power to declare war.' },
    { n: 2, title: 'The Executive Branch', plain: 'The President carries out the laws and leads the armed forces. The President serves a four-year term and is chosen by electors.' },
    { n: 3, title: 'The Judicial Branch', plain: 'The Supreme Court and the lower federal courts decide cases about the law. Federal judges hold their jobs for as long as they keep good behavior, usually for life.' },
    { n: 4, title: 'The States', plain: 'Each state must respect the laws and court decisions of the other states. Congress can let new states join the Union, and the nation promises to protect the states.' },
    { n: 5, title: 'Changing the Constitution', plain: 'A change is proposed by two-thirds of both houses of Congress, or by a convention Congress calls when two-thirds of the states ask for one. Three-fourths of the states must then approve it.' },
    { n: 6, title: 'The Supreme Law', plain: 'The Constitution and the laws made under it are the highest law of the land. Officials must promise to support the Constitution, and no religious test can be required for a federal office.' },
    { n: 7, title: 'Ratification', plain: 'The Constitution would take effect once nine of the thirteen states approved it. The ninth state approved it in 1788.' }
  ];

  var BRANCHES = [
    { id: 'legislative', name: 'Legislative Branch', who: 'Congress', does: 'makes the laws' },
    { id: 'executive', name: 'Executive Branch', who: 'the President', does: 'carries out the laws' },
    { id: 'judicial', name: 'Judicial Branch', who: 'the courts', does: 'decides what the laws mean in a case' }
  ];

  var CHECKS = [
    { id: 'ck1', from: 'executive', to: 'legislative', text: 'The President can veto a bill that Congress has passed.' },
    { id: 'ck2', from: 'legislative', to: 'executive', text: 'Congress can override a veto if two-thirds of the House and two-thirds of the Senate vote to.' },
    { id: 'ck3', from: 'legislative', to: 'executive', text: 'The House can impeach the President, and the Senate can try the President and remove him or her from office by a two-thirds vote.' },
    { id: 'ck4', from: 'legislative', to: 'executive', text: 'The Senate must approve the President’s top choices, such as Cabinet members.' },
    { id: 'ck5', from: 'legislative', to: 'executive', text: 'The Senate must approve a treaty by a two-thirds vote before it takes effect.' },
    { id: 'ck6', from: 'legislative', to: 'executive', text: 'The government can spend money only when Congress agrees to it. This is the power of the purse.' },
    { id: 'ck7', from: 'legislative', to: 'executive', text: 'Only Congress can declare war, even though the President is commander in chief of the armed forces.' },
    { id: 'ck8', from: 'executive', to: 'judicial', text: 'The President nominates the judges of the Supreme Court and the other federal courts.' },
    { id: 'ck9', from: 'executive', to: 'judicial', text: 'The President can pardon a person accused of or convicted of a federal crime.' },
    { id: 'ck10', from: 'legislative', to: 'judicial', text: 'The Senate must confirm the President’s choices for federal judges.' },
    { id: 'ck11', from: 'legislative', to: 'judicial', text: 'The House can impeach a federal judge, and the Senate can remove the judge by a two-thirds vote.' },
    { id: 'ck12', from: 'legislative', to: 'judicial', text: 'Congress creates the lower federal courts and decides how many there are.' },
    { id: 'ck13', from: 'judicial', to: 'legislative', text: 'The courts can rule that a law passed by Congress goes against the Constitution. This is called judicial review.' },
    { id: 'ck14', from: 'judicial', to: 'executive', text: 'The courts can rule that something the President or a federal agency did goes against the Constitution or the law.' },
    { id: 'ck15', from: 'judicial', to: 'legislative', text: 'The Chief Justice presides over the Senate trial when a President is impeached.' }
  ];

  var BRANCH_SCENARIOS = [
    { id: 'wb1', answer: 'legislative', text: 'The House and the Senate both vote to pass a bill that pays for new bridges.',
      why: 'Article I gives Congress the power to make laws, and a bill is a proposed law.' },
    { id: 'wb2', answer: 'executive', text: 'The President signs a bill, and it becomes a law.',
      why: 'Article I, Section 7 gives the President, the head of the executive branch, the job of signing or vetoing each bill Congress passes.' },
    { id: 'wb3', answer: 'judicial', text: 'A federal judge runs a trial about a federal crime and explains the law to the jury.',
      why: 'Article III gives the federal courts the power to hear cases about federal law.' },
    { id: 'wb4', answer: 'legislative', text: 'The Senate votes on whether to approve a treaty with another country.',
      why: 'A treaty needs the approval of two-thirds of the Senate, and the Senate is part of Congress.' },
    { id: 'wb5', answer: 'executive', text: 'The President chooses the head of a federal department, such as the Department of Transportation.',
      why: 'The President names the people who lead the executive departments (the Senate must then approve them).' },
    { id: 'wb6', answer: 'judicial', text: 'The Supreme Court hears a case and decides how a law applies to it.',
      why: 'Deciding cases and explaining what the law means in them is the work of the courts.' },
    { id: 'wb7', answer: 'executive', text: 'The President gives orders to the armed forces as their commander in chief.',
      why: 'Article II makes the President the commander in chief of the armed forces.' },
    { id: 'wb8', answer: 'legislative', text: 'Congress votes on how much money to spend on national parks.',
      why: 'Congress holds the power of the purse: it decides how federal money is spent.' },
    { id: 'wb9', answer: 'executive', text: 'The President pardons a person who was convicted of a federal crime.',
      why: 'Article II gives the President the power to grant pardons for federal crimes.' },
    { id: 'wb10', answer: 'judicial', text: 'A court decides that a law goes against the Constitution and cannot be used.',
      why: 'Courts can strike down a law that conflicts with the Constitution. This is called judicial review.' },
    { id: 'wb11', answer: 'legislative', text: 'The House of Representatives votes to impeach a federal official.',
      why: 'Article I gives the House the sole power of impeachment. Impeachment is the first step toward removing an official.' },
    { id: 'wb12', answer: 'executive', text: 'The President and the President’s team meet with leaders from another country to work out a treaty.',
      why: 'Article II lets the President make treaties, with the Senate’s approval.' },
    { id: 'wb13', answer: 'judicial', text: 'The Supreme Court settles an argument between two states.',
      why: 'Article III gives the Supreme Court the power to hear cases between states.' },
    { id: 'wb14', answer: 'legislative', text: 'Congress sets up a new lower federal court.',
      why: 'Article III lets Congress create courts below the Supreme Court.' },
    { id: 'wb15', answer: 'judicial', text: 'A federal judge looks over federal agents’ request for a search warrant and signs it.',
      why: 'A judge decides whether there is good reason (probable cause) for the warrant the Fourth Amendment describes, so this is a job for the courts.' }
  ];

  var POWER_KINDS = [
    { id: 'delegated', name: 'Delegated', means: 'given to the national government by the Constitution' },
    { id: 'reserved', name: 'Reserved', means: 'kept by the states or the people (the Tenth Amendment)' },
    { id: 'concurrent', name: 'Concurrent', means: 'shared by the national government and the states' }
  ];

  var POWER_SCENARIOS = [
    { id: 'wp1', answer: 'delegated', text: 'Making coins and printing the nation’s money.',
      why: 'Article I gives Congress the power to coin money, and Article I, Section 10 forbids the states to do it.' },
    { id: 'wp2', answer: 'reserved', text: 'Giving a person a driver’s license.',
      why: 'The Constitution does not give this job to the national government, so the Tenth Amendment leaves it to the states.' },
    { id: 'wp3', answer: 'concurrent', text: 'Collecting taxes.',
      why: 'Congress can tax under Article I, and the states kept their own power to tax, so both levels collect taxes.' },
    { id: 'wp4', answer: 'delegated', text: 'Declaring war on another country.',
      why: 'Article I gives Congress the power to declare war.' },
    { id: 'wp5', answer: 'reserved', text: 'Deciding how many days a year a state’s public schools must be open.',
      why: 'The Constitution does not give this power to the national government, so the Tenth Amendment leaves it to the states.' },
    { id: 'wp6', answer: 'concurrent', text: 'Borrowing money.',
      why: 'Congress can borrow money on the credit of the United States, and states can borrow too.' },
    { id: 'wp7', answer: 'delegated', text: 'Making treaties with other countries.',
      why: 'Article II lets the President make treaties with the Senate’s approval, and Article I, Section 10 says the states cannot.' },
    { id: 'wp8', answer: 'reserved', text: 'Setting up a city or county government.',
      why: 'Cities and counties are created under state law, so this power belongs to the states.' },
    { id: 'wp9', answer: 'concurrent', text: 'Building roads and highways.',
      why: 'Congress pays for and sets rules for highways such as the interstates, and states build and repair their own roads, so both levels have a part.' },
    { id: 'wp10', answer: 'delegated', text: 'Running the post office.',
      why: 'Article I gives Congress the power to set up post offices and post roads.' },
    { id: 'wp11', answer: 'reserved', text: 'Deciding the speed limit on a state road.',
      why: 'The Constitution does not give this power to the national government, so it is left to the states.' },
    { id: 'wp12', answer: 'concurrent', text: 'Setting up courts.',
      why: 'Congress creates the lower federal courts, and each state has its own court system.' },
    { id: 'wp13', answer: 'delegated', text: 'Setting the rules for how a person from another country becomes a citizen.',
      why: 'Article I gives Congress the power to set one rule for naturalization for the whole country.' },
    { id: 'wp14', answer: 'reserved', text: 'Requiring a license before a person can work as a barber or hair stylist.',
      why: 'The Constitution does not give this power to the national government, so licensing most jobs is left to the states.' },
    { id: 'wp15', answer: 'concurrent', text: 'Making and enforcing laws against crimes.',
      why: 'Congress makes federal crimes, and each state makes its own criminal laws, so both levels have this power.' }
  ];

  /* ---- Landmark Supreme Court cases (WH11, AI-430, 2026-12-18) ---- */
  var CASES = [
    { id: 'c01', name: 'Marbury v. Madison', year: 1803, vote: 'Unanimous (4-0; two justices did not take part)', clause: 'Article III',
      question: 'Can the Supreme Court decide that a law passed by Congress goes against the Constitution?',
      ruling: 'Yes: it is the courts’ job to say what the law is, so a law that conflicts with the Constitution cannot stand.',
      scenario: 'A man is appointed to a government job, but the new officials will not deliver his signed papers. He asks the Supreme Court to order it, and the Court says the law letting him ask goes too far.' },
    { id: 'c02', name: 'McCulloch v. Maryland', year: 1819, vote: 'Unanimous', clause: 'Article I and Article VI',
      question: 'Can Congress set up a national bank, and can a state tax it?',
      ruling: 'Congress may set up a national bank under its implied powers, and a state cannot tax it.',
      scenario: 'Congress sets up a bank to handle the nation’s money, and a state tries to tax the bank’s branch inside its borders.' },
    { id: 'c03', name: 'Gibbons v. Ogden', year: 1824, vote: 'Unanimous (6-0; one justice did not take part)', clause: 'Article I',
      question: 'Who controls trade between states on the waterways: Congress or a state?',
      ruling: 'Congress: its power over trade between the states includes travel by water, so a state’s steamboat monopoly gave way to a federal license.',
      scenario: 'A state gives one company the only right to run steamboats on its waters, but a rival holds a federal license for the same route.' },
    { id: 'c04', name: 'Dred Scott v. Sandford', year: 1857, vote: '7-2', clause: 'Article IV and the Fifth Amendment',
      question: 'Could a man born into slavery, who had lived in free territory, be a citizen and sue in federal court?',
      ruling: 'No: the Court said Black Americans could not be citizens and Congress could not ban slavery in the territories, and the 13th and 14th Amendments later overturned it.',
      scenario: 'An enslaved man who lived for years in a free state and a free territory sues in federal court for his freedom.' },
    { id: 'c05', name: 'Plessy v. Ferguson', year: 1896, vote: '7-1 (one justice did not take part)', clause: 'Fourteenth Amendment',
      question: 'Can a state require separate railroad cars for Black and white passengers?',
      ruling: 'Yes: the Court allowed state laws requiring separate facilities for different races if the facilities were equal, a rule the Court overturned in 1954.',
      scenario: 'A man is arrested for sitting in a railroad car set aside for passengers of another race, and he challenges the state law.' },
    { id: 'c06', name: 'Schenck v. United States', year: 1919, vote: 'Unanimous', clause: 'First Amendment',
      question: 'Can the government punish speech that urges people to resist the draft during a war?',
      ruling: 'Yes: speech that creates a clear and present danger of harm the government may prevent can be punished.',
      scenario: 'During a war, a group mails leaflets urging men to resist the draft, and the government charges them under a law against interfering with the draft.' },
    { id: 'c07', name: 'Korematsu v. United States', year: 1944, vote: '6-3', clause: 'Fifth Amendment',
      question: 'Could the government order people of Japanese ancestry to leave the West Coast during World War II?',
      ruling: 'Yes: the Court upheld the order as a wartime need, but in 2018 the Court said the decision was wrong the day it was decided.',
      scenario: 'In wartime, a man refuses a military order to leave his home area because of his family’s ancestry, and he is arrested.' },
    { id: 'c08', name: 'Brown v. Board of Education', year: 1954, vote: 'Unanimous', clause: 'Fourteenth Amendment',
      question: 'Does separating public school students by race break the Constitution?',
      ruling: 'Yes: separate public schools for Black and white students are unequal and break the equal protection promise of the 14th Amendment.',
      scenario: 'A father asks a court to let his daughter attend the public school near their home instead of a school for Black children far away.' },
    { id: 'c09', name: 'Mapp v. Ohio', year: 1961, vote: '6-3', clause: 'Fourth Amendment',
      question: 'Can evidence found in an illegal search be used in a state court trial?',
      ruling: 'No: evidence taken in a search that breaks the 4th Amendment cannot be used in state courts either.',
      scenario: 'Police push their way into a home without a proper warrant, find some items, and use them to charge the owner.' },
    { id: 'c10', name: 'Engel v. Vitale', year: 1962, vote: '6-1 (two justices did not take part)', clause: 'First Amendment',
      question: 'Can public schools lead students in a prayer written by government officials?',
      ruling: 'No: a prayer written by officials and led in public schools goes against the First Amendment’s ban on the government setting up religion.',
      scenario: 'A local school board has each class begin the day with a short prayer that state officials wrote, and some families object.' },
    { id: 'c11', name: 'Gideon v. Wainwright', year: 1963, vote: 'Unanimous', clause: 'Sixth Amendment',
      question: 'Must a state give a lawyer to a person charged with a serious crime who cannot pay for one?',
      ruling: 'Yes: the 6th Amendment right to a lawyer applies in state courts, so the state must provide one.',
      scenario: 'A man charged with a crime asks the judge for a lawyer because he cannot afford one, and the judge says no.' },
    { id: 'c12', name: 'Miranda v. Arizona', year: 1966, vote: '5-4', clause: 'Fifth Amendment',
      question: 'What must police tell a person in custody before they question that person?',
      ruling: 'Police must warn a person in custody of the right to stay silent, that words can be used against them, and of the right to a lawyer.',
      scenario: 'Police question a person in custody without saying anything about the right to stay silent or to have a lawyer, then use the confession at trial.' },
    { id: 'c13', name: 'Tinker v. Des Moines', year: 1969, vote: '7-2', clause: 'First Amendment',
      question: 'Can a school stop students from quietly wearing armbands to protest a war?',
      ruling: 'No: students keep their free speech rights at school, and a school must have good reason to expect a substantial disruption before it limits them.',
      scenario: 'Students wear black armbands to class to protest a war, and the school suspends them even though the armbands cause no disruption.' },
    { id: 'c14', name: 'New York Times Co. v. United States', year: 1971, vote: '6-3', clause: 'First Amendment',
      question: 'Can the government stop newspapers from printing secret government papers about a war?',
      ruling: 'No: the government did not give a strong enough reason to block the papers before they were printed.',
      scenario: 'A newspaper plans to print a secret government study of a war, and the government asks a court to stop it before it is printed.' },
    { id: 'c15', name: 'Wisconsin v. Yoder', year: 1972, vote: 'Majority (two justices did not take part)', clause: 'First Amendment',
      question: 'Can a state require Amish teenagers to go to school past the eighth grade?',
      ruling: 'No: the First Amendment’s protection of religious practice let Amish families end formal schooling after eighth grade.',
      scenario: 'A religious community says high school goes against its faith and keeps its teenagers home, and the state says the attendance law applies.' },
    { id: 'c16', name: 'United States v. Nixon', year: 1974, vote: 'Unanimous (8-0; one justice did not take part)', clause: 'Article II and Article III',
      question: 'Can a president refuse to hand over evidence a court needs for a criminal trial?',
      ruling: 'No: a president’s claim of confidentiality is not absolute, so the President had to turn over the tape recordings.',
      scenario: 'A court orders the President to hand over recordings needed in a criminal trial, and the President says they must stay private.' },
    { id: 'c17', name: 'New Jersey v. T.L.O.', year: 1985, vote: '6-3', clause: 'Fourth Amendment',
      question: 'What reason must a school official have to search a student’s belongings?',
      ruling: 'The 4th Amendment applies in schools, but officials need only reasonable suspicion, not a warrant or probable cause, to search a student.',
      scenario: 'A teacher reports a student for smoking in the restroom, and an assistant principal searches the student’s purse.' },
    { id: 'c18', name: 'Bethel School District v. Fraser', year: 1986, vote: '7-2', clause: 'First Amendment',
      question: 'Can a school punish a student for a crude speech given at a school assembly?',
      ruling: 'Yes: schools may punish vulgar or lewd speech at school events, even if it might be allowed elsewhere.',
      scenario: 'At a school assembly, a student gives a speech nominating a classmate for office using crude, suggestive language, and the school suspends him.' },
    { id: 'c19', name: 'Hazelwood School District v. Kuhlmeier', year: 1988, vote: '5-3 (one seat was vacant)', clause: 'First Amendment',
      question: 'Can a principal remove stories from a school-sponsored student newspaper?',
      ruling: 'Yes: schools may control what a school-sponsored paper prints if their reasons relate to real teaching concerns.',
      scenario: 'A principal takes out two pages, including two articles he objects to, from a student newspaper that is part of a journalism class before it is printed.' },
    { id: 'c20', name: 'Texas v. Johnson', year: 1989, vote: '5-4', clause: 'First Amendment',
      question: 'Can a state punish a person for burning the American flag as a political protest?',
      ruling: 'No: burning a flag in protest is a kind of speech the First Amendment protects, even though many people find it offensive.',
      scenario: 'At a political protest, a person burns an American flag, and the state charges him under a law against desecrating a flag.' }
  ];

  global.CcData = {
    AMENDMENTS: AMENDMENTS,
    TEXTS: TEXTS,
    SCENARIOS: SCENARIOS,
    SCOPES: SCOPES,
    ARTICLES: ARTICLES,
    BRANCHES: BRANCHES,
    CHECKS: CHECKS,
    BRANCH_SCENARIOS: BRANCH_SCENARIOS,
    POWER_KINDS: POWER_KINDS,
    POWER_SCENARIOS: POWER_SCENARIOS,
    CASES: CASES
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
