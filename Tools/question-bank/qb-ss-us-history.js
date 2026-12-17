/* qb-ss-us-history.js — the question bank's read-only seed set "ss-us": 60
   United States history questions for the social studies classroom (wishlist
   2026-12-13 WH01, set 3 of 4, AI-404). `window.SsBankUsHistory`. Pure data;
   nothing here touches storage or the page.

   No tool owns these questions: they exist only as a seed set. 030 Review Game
   Board, 018 QR Scavenger Hunt, 019 Escape Room, 020 Bracket Tournament and 040
   Vocabulary Flashcards load this file after qb-ss-economics.js, and on those
   pages a teacher plays from the set or copies single questions into their own
   bank (QuestionBank.registerSet; nothing is stored). On a page without
   _shared/question-bank.js it only publishes SsBankUsHistory.

     SsBankUsHistory.SET_ID      'ss-us'  (ids become 'seed:ss-us:us01' ...)
     SsBankUsHistory.UNITS       the seven units, in order, with their sizes
     SsBankUsHistory.BANDS       ['Grades 6-8', 'Grades 9-12'] (decision A1)
     SsBankUsHistory.rows()      copies of the rows [id, unit, band, prompt, answer]
     SsBankUsHistory.questions() the rows as bank questions
                                 { id, prompt, answer, unit, tags: [band] }
     SsBankUsHistory.registered  what registerSet returned, or null

   THE RULES THE ROWS KEEP (Tools/question-bank/test/ss-sets.test.mjs holds
   the ones a script can see): an answer is a word or a short phrase and is
   right for its own prompt only, so the boards can draw the other answers as
   wrong choices; no row repeats one of 062 Geography Bee's civics questions
   (bi200-bi229: the Declaration's author and year, the 13th and 19th
   Amendments, Marbury and the rest) or a Civics or Economics row in
   substance: founding documents, amendments and court cases belong to Civics,
   so this set asks about the events around them (Shays' Rebellion, the
   Emancipation Proclamation, the Civil Rights Act) and not about the
   documents themselves; slavery, the removal of Native nations, the wartime
   incarceration of Japanese Americans and the civil rights movement are
   stated plainly and accurately, without graphic detail and without
   judgment words; every date is exact; no living officeholder is named.
   About 80% of the rows are tagged "Grades 6-8", the rest "Grades 9-12".

   Sources: the standard content of middle and high school United States
   history (the C3 Framework's history strand and state 8th and 11th grade
   standards), the National Park Service and National Archives pages on the
   places and records named, and the Library of Congress. Every prompt and
   answer was read against those by a second model before this shipped
   (HISTORY.md, AI-404).

   Plain global script; the Node suite runs it in a vm. */
(function (global) {
  'use strict';

  var SET_ID = 'ss-us';
  var G68 = 'Grades 6-8', G912 = 'Grades 9-12';
  var BANDS = [G68, G912];

  var UNITS = [
    { name: 'Colonial America', count: 8 },
    { name: 'Revolution and Founding', count: 10 },
    { name: 'Early Republic and Expansion', count: 8 },
    { name: 'Civil War and Reconstruction', count: 8 },
    { name: 'Industry, Immigration and Progressives', count: 8 },
    { name: 'World Wars and Depression', count: 8 },
    { name: 'Cold War and Civil Rights', count: 10 }
  ];

  var U1 = 'Colonial America', U2 = 'Revolution and Founding', U3 = 'Early Republic and Expansion',
    U4 = 'Civil War and Reconstruction', U5 = 'Industry, Immigration and Progressives',
    U6 = 'World Wars and Depression', U7 = 'Cold War and Civil Rights';

  /* [id, unit, band, prompt, answer]. Ids are never reused or renumbered. */
  var ROWS = [
    // ---- Colonial America (8) ----
    ['us01', U1, G68, 'Which settlement, founded in Virginia in 1607, was the first permanent English settlement in North America?', 'Jamestown'],
    ['us02', U1, G68, 'Which cash crop, first grown for sale there by John Rolfe, became the base of colonial Virginia’s economy?', 'Tobacco'],
    ['us03', U1, G68, 'What agreement did the Pilgrims sign aboard their ship in 1620, promising to make and obey fair laws for their new colony?', 'The Mayflower Compact'],
    ['us04', U1, G68, 'What was the first elected lawmaking assembly in the English colonies, which first met in Virginia in 1619?', 'The House of Burgesses'],
    ['us05', U1, G68, 'Which colony did William Penn found in 1681 as a place of religious freedom, especially for Quakers?', 'Pennsylvania'],
    ['us06', U1, G68, 'What was the forced voyage of enslaved Africans across the Atlantic Ocean to the Americas called?', 'The Middle Passage'],
    ['us07', U1, G68, 'Which war of 1675-1676 in New England was fought between English colonists and Native peoples led by the Wampanoag leader Metacom?', 'King Philip’s War'],
    ['us08', U1, G912, 'Which religious revival of the 1730s and 1740s, spread by preachers such as Jonathan Edwards and George Whitefield, swept the colonies?', 'The (First) Great Awakening'],

    // ---- Revolution and Founding (10) ----
    ['us09', U2, G68, 'Which 1765 law passed by Parliament taxed printed papers in the colonies, such as newspapers and legal documents?', 'The Stamp Act'],
    ['us10', U2, G68, 'What is the name for the March 1770 event in which British soldiers fired into a crowd in Boston, killing five colonists?', 'The Boston Massacre'],
    ['us11', U2, G68, 'What protest took place in December 1773, when colonists dumped chests of the East India Company’s tea into Boston Harbor?', 'The Boston Tea Party'],
    ['us12', U2, G68, 'Where were the first shots of the Revolutionary War fired, on April 19, 1775?', 'Lexington and Concord'],
    ['us13', U2, G68, 'Which 1776 pamphlet by Thomas Paine argued in plain language that the colonies should break away from Britain?', 'Common Sense'],
    ['us14', U2, G68, 'Which 1777 American victory in New York helped convince France to become an ally of the United States?', 'The Battle of Saratoga'],
    ['us15', U2, G68, 'At which camp did George Washington’s Continental Army spend the hard winter of 1777-1778, drilled by Baron von Steuben?', 'Valley Forge'],
    ['us16', U2, G68, 'At which Virginia town did General Cornwallis surrender to American and French forces in October 1781?', 'Yorktown'],
    ['us17', U2, G912, 'Which 1783 treaty ended the Revolutionary War, with Britain recognizing American independence?', 'The Treaty of Paris (1783)'],
    ['us18', U2, G912, 'Which 1786-1787 uprising of Massachusetts farmers over debts and taxes convinced many leaders that the national government was too weak?', 'Shays’ Rebellion'],

    // ---- Early Republic and Expansion (8) ----
    ['us19', U3, G68, 'Which 1803 land purchase from France roughly doubled the size of the United States?', 'The Louisiana Purchase'],
    ['us20', U3, G68, 'Which two captains led the Corps of Discovery to the Pacific Ocean and back between 1804 and 1806?', 'Lewis and Clark'],
    ['us21', U3, G68, 'In which war did British troops burn the White House and the Capitol in August 1814?', 'The War of 1812'],
    ['us22', U3, G68, 'Which 1823 statement of U.S. policy warned European nations not to set up new colonies in the Americas?', 'The Monroe Doctrine'],
    ['us23', U3, G68, 'What is the forced removal of the Cherokee Nation from the Southeast to Indian Territory in 1838-1839, during which thousands died, called?', 'The Trail of Tears'],
    ['us24', U3, G68, 'What was the belief, widespread in the 1840s, that the United States was meant to spread across North America to the Pacific Ocean?', 'Manifest Destiny'],
    ['us25', U3, G912, 'Which 1820 agreement in Congress admitted Maine as a free state and banned slavery in most of the Louisiana Territory north of a set line?', 'The Missouri Compromise'],
    ['us26', U3, G912, 'Which 1848 treaty ended the war with Mexico and gave the United States California and much of the Southwest?', 'The Treaty of Guadalupe Hidalgo'],

    // ---- Civil War and Reconstruction (8) ----
    ['us27', U4, G68, 'Who escaped slavery in Maryland and then went back many times to lead others to freedom on the Underground Railroad?', 'Harriet Tubman'],
    ['us28', U4, G68, 'Which abolitionist escaped slavery, became a famous speaker, and published the story of his life in 1845?', 'Frederick Douglass'],
    ['us29', U4, G68, 'Which 1852 novel by Harriet Beecher Stowe turned many Northern readers against slavery?', 'Uncle Tom’s Cabin'],
    ['us30', U4, G68, 'At which fort in the harbor of Charleston, South Carolina, were the first shots of the Civil War fired in April 1861?', 'Fort Sumter'],
    ['us31', U4, G68, 'Which document issued by President Lincoln, in effect from January 1, 1863, declared enslaved people in the states in rebellion to be free?', 'The Emancipation Proclamation'],
    ['us32', U4, G68, 'Which three-day battle, July 1-3, 1863, ended Confederate General Robert E. Lee’s second invasion of the North?', 'The Battle of Gettysburg'],
    ['us33', U4, G68, 'Which federal agency, created in 1865, helped formerly enslaved people with food, schools and fair work contracts?', 'The Freedmen’s Bureau'],
    ['us34', U4, G912, 'Which deal settled the disputed presidential election of 1876, giving Rutherford B. Hayes the presidency and ending the use of federal troops to back Reconstruction governments in the South?', 'The Compromise of 1877'],

    // ---- Industry, Immigration and Progressives (8) ----
    ['us35', U5, G68, 'Through which immigration station in New York Harbor did more than 12 million immigrants pass between 1892 and 1954?', 'Ellis Island'],
    ['us36', U5, G68, 'Which 1882 law was the first major U.S. law to bar immigrants of one nationality from entering the country?', 'The Chinese Exclusion Act'],
    ['us37', U5, G68, 'Which railroad, finished at Promontory Summit, Utah, in 1869, first linked the railroads of the East with California?', 'The transcontinental railroad'],
    ['us38', U5, G68, 'Who received a patent in 1876 for the telephone?', 'Alexander Graham Bell'],
    ['us39', U5, G68, 'What name was given to the writers of the early 1900s, such as Upton Sinclair, who exposed problems like unsafe food and dishonest government?', 'Muckrakers'],
    ['us40', U5, G68, 'Which Chicago settlement house did Jane Addams and Ellen Gates Starr open in 1889 to serve immigrant families?', 'Hull House'],
    ['us41', U5, G912, 'Which 1911 disaster at a New York City garment factory killed 146 workers and led to new workplace safety laws?', 'The Triangle Shirtwaist Factory fire'],
    ['us42', U5, G912, 'Which 1890 law was the first federal law against monopolies and trusts?', 'The Sherman Antitrust Act'],

    // ---- World Wars and Depression (8) ----
    ['us43', U6, G68, 'Which British passenger ship, sunk by a German submarine in 1915 with 128 Americans among the dead, turned many Americans against Germany?', 'The Lusitania'],
    ['us44', U6, G68, 'What was the movement of about six million Black Americans from the rural South to cities in the North and West, from about 1910 to 1970, called?', 'The Great Migration'],
    ['us45', U6, G68, 'What name is given to October 29, 1929, the worst day of the stock market crash that helped bring on the Great Depression?', 'Black Tuesday'],
    ['us46', U6, G68, 'What did Franklin D. Roosevelt call his programs of relief, recovery and reform in the 1930s?', 'The New Deal'],
    ['us47', U6, G68, 'What was the drought-struck part of the southern Great Plains in the 1930s, where huge dust storms drove many families from their farms, called?', 'The Dust Bowl'],
    ['us48', U6, G68, 'On what date did Japan attack the U.S. naval base at Pearl Harbor, Hawaii?', 'December 7, 1941'],
    ['us49', U6, G912, 'During World War II, what was the forced removal of about 120,000 people of Japanese ancestry on the West Coast, most of them U.S. citizens, to guarded camps called?', 'Japanese American incarceration (internment)'],
    ['us50', U6, G912, 'What was the secret U.S. program that built the first atomic bombs during World War II called?', 'The Manhattan Project'],

    // ---- Cold War and Civil Rights (10) ----
    ['us51', U7, G68, 'What was the U.S. program, begun in 1948, that gave billions of dollars to help rebuild Western Europe after World War II?', 'The Marshall Plan'],
    ['us52', U7, G68, 'What was the effort of 1948-1949 in which American and British planes flew food and fuel into West Berlin during a Soviet blockade called?', 'The Berlin Airlift'],
    ['us53', U7, G68, 'What 1962 standoff between the United States and the Soviet Union over nuclear missiles in Cuba brought the two close to nuclear war?', 'The Cuban Missile Crisis'],
    ['us54', U7, G68, 'Whose arrest for refusing to give up her bus seat in Montgomery, Alabama, in December 1955 started a bus boycott that lasted more than a year?', 'Rosa Parks'],
    ['us55', U7, G68, 'At which August 1963 gathering of about 250,000 people did Martin Luther King Jr. give his “I Have a Dream” speech?', 'The March on Washington'],
    ['us56', U7, G68, 'Which 1964 law banned discrimination in jobs based on race, color, religion, sex or national origin, and ended segregation in public places such as hotels and restaurants?', 'The Civil Rights Act of 1964'],
    ['us57', U7, G68, 'Which 1965 law suspended literacy tests and sent federal officials to register voters where Black citizens had been kept from voting?', 'The Voting Rights Act of 1965'],
    ['us58', U7, G68, 'In 1957, President Eisenhower sent federal troops to which city’s Central High School so that nine Black students could attend?', 'Little Rock, Arkansas'],
    ['us59', U7, G912, 'What was the U.S. policy, from the late 1940s on, of stopping communism from spreading to more countries called?', 'Containment'],
    ['us60', U7, G912, 'Which 1964 resolution of Congress gave President Lyndon Johnson broad power to use military force in Vietnam?', 'The Gulf of Tonkin Resolution']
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
    TITLE: 'US History',
    UNITS: UNITS.map(function (u) { return { name: u.name, count: u.count }; }),
    BANDS: BANDS.slice(),
    rows: rows,
    questions: questions,
    registered: null
  };
  global.SsBankUsHistory = api;

  if (global.QuestionBank && global.QuestionBank.registerSet) {
    api.registered = global.QuestionBank.registerSet({
      id: SET_ID, title: 'US History', source: 'the social studies question pack (AI_Tools)',
      note: 'Colonial America, the Revolution and founding, the early republic and expansion, the Civil War and Reconstruction, industry, immigration and progressives, the world wars and the Depression, and the Cold War and civil rights. Tagged by grade band.',
      questions: questions()
    });
  }
})(typeof window !== 'undefined' ? window : globalThis);
