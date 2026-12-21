/* Timeline Builder — starter pack 2, part 1: the six US timelines (wishlist WH04, AI-450).

   Adds six finished timelines to the Starter menu through
   TimelineStarters.register(), after the ten in tlb-starters.js (which keep
   their order and keys). Load this file right after tlb-starters.js. Part 2
   (the six world timelines) will register from this same file.

   Every content rule in tlb-starters.js's header holds here: conventional
   dates, "about" or "traditional date" in displayDate where a date is not
   exact, descriptions of at most 240 characters and two sentences, places
   only where they help the map, two-decimal coordinates, eras inside the
   span. Wording for removal, the Trail of Tears and Wounded Knee is plain and
   not graphic, written for grades 6 to 12.

   Places in these six stay inside one region so the auto-fitted map is not
   squashed by a distant pin. The Cold War timeline pins only Berlin and
   Moscow (a map of Europe); the American events there, and Korea, Cuba,
   Vietnam and the Moon, are named in their descriptions instead. Events whose
   places sit close to another pin carry none (Point Comfort
   beside Jamestown, Salem beside Boston).

   Plain global script. Needs window.TimelineStarters (tlb-starters.js) first;
   without it the file does nothing, so the menu is the ten it was. */
(function (global) {
  'use strict';

  var starters = global.TimelineStarters;
  if (!starters || typeof starters.register !== 'function') return;
  var kit = starters.kit;
  var ev = kit.ev, at = kit.at, timeline = kit.timeline;
  var SAND = kit.SAND, SAGE = kit.SAGE, LILAC = kit.LILAC;

  var DC = function () { return at('Washington, D.C.', 38.89, -77.04); };
  var NYC = function () { return at('New York City', 40.71, -74.01); };
  var BERLIN = function () { return at('Berlin, Germany', 52.52, 13.40); };
  var MOSCOW = function () { return at('Moscow, Russia', 55.76, 37.62); };

  function colonialAmerica() {
    return timeline('Colonial America', 'Colonial America: When and Where', [
      ['Settlement', 1607, 1650, SAND],
      ['Growing colonies', 1651, 1743, SAGE],
      ['Imperial wars', 1744, 1763, LILAC]
    ], [
      ev(1, 1607, null, 'Jamestown founded', 'Settlement', 'May 14, 1607',
        'English settlers founded Jamestown on the homeland of the Powhatan people. It became the first lasting English settlement in North America.',
        at('Jamestown, Virginia', 37.21, -76.78)),
      ev(2, 1619, null, 'House of Burgesses meets', 'Government', 'July 30, 1619',
        'The first elected assembly in England’s North American colonies met at Jamestown to make laws for Virginia.',
        at('Jamestown, Virginia', 37.21, -76.78)),
      ev(3, 1619, null, 'First Africans brought to Virginia', 'Slavery', 'August 1619',
        'A ship brought about 20 captive Africans to Point Comfort, Virginia. 1619 is often marked as the start of slavery in the English colonies that became the United States.',
        null),
      ev(4, 1620, null, 'Mayflower Compact and Plymouth', 'Settlement', 'November 1620',
        'Before landing, the Pilgrims aboard the Mayflower signed an agreement to make fair laws for their colony. They built Plymouth on the homeland of the Wampanoag people, at the village of Patuxet.',
        at('Plymouth, Massachusetts', 41.96, -70.67)),
      ev(5, 1630, null, 'Massachusetts Bay Colony begins', 'Settlement', '1630',
        'John Winthrop led a fleet of Puritans who settled Boston. Thousands more followed in the 1630s.',
        at('Boston, Massachusetts', 42.36, -71.06)),
      ev(6, 1636, null, 'Providence founded', 'Settlement', '1636',
        'Roger Williams, forced out of Massachusetts over his religious views, founded Providence. His colony, Rhode Island, welcomed people of many faiths.',
        at('Providence, Rhode Island', 41.82, -71.41)),
      ev(7, 1681, null, 'Pennsylvania founded', 'Settlement', 'March 4, 1681',
        'William Penn, a Quaker, received a charter from King Charles II for a colony of his own. He planned Philadelphia as a city of religious freedom and peace.',
        at('Philadelphia, Pennsylvania', 39.95, -75.17)),
      ev(8, 1692, 1693, 'Salem witch trials', 'Religion and belief', '1692 to 1693',
        'Fear of witchcraft led to trials in Salem, Massachusetts. About 200 people were accused, and 20 were executed before the trials ended in 1693.',
        null),
      ev(9, 1733, null, 'Georgia founded', 'Settlement', 'February 12, 1733',
        'James Oglethorpe founded Savannah, the first town in Georgia, the last of the thirteen British colonies. It stood between the Carolinas and Spanish Florida.',
        at('Savannah, Georgia', 32.08, -81.09)),
      ev(10, 1740, null, 'The Great Awakening', 'Religion and belief', '1730s and 1740s',
        'Preachers such as Jonathan Edwards and the traveling preacher George Whitefield drew huge crowds. The revival spread across the colonies and led many people to join new churches.',
        null),
      ev(11, 1754, 1763, 'French and Indian War', 'War', '1754 to 1763',
        'Britain and France, each with Native allies, fought over the Ohio River valley and other lands. Britain won Canada and most of the French land east of the Mississippi River.',
        null),
      ev(12, 1763, null, 'Proclamation of 1763', 'Government', 'October 7, 1763',
        'King George III banned colonists from settling west of the Appalachian Mountains, partly to keep peace with Native nations. Many colonists were angry about the limit.',
        null)
    ]);
  }

  function earlyRepublic() {
    return timeline('Early Republic', 'The Early Republic: When and Where', [
      ['Confederation', 1781, 1788, SAND],
      ['New nation', 1789, 1800, SAGE],
      ['Expansion and war', 1801, 1820, LILAC]
    ], [
      ev(1, 1781, null, 'Articles of Confederation take effect', 'Government', 'March 1, 1781',
        'The first national government of the United States began. It had a weak Congress that could not collect taxes and no separate executive branch to enforce laws.',
        null),
      ev(2, 1786, 1787, 'Shays’ Rebellion', 'War and conflict', '1786 to 1787',
        'Farmers in western Massachusetts, burdened by debts and taxes, shut down courts in protest. The uprising convinced many leaders that the national government needed to be stronger.',
        at('Springfield, Massachusetts', 42.10, -72.59)),
      ev(3, 1787, null, 'Northwest Ordinance', 'Government', 'July 13, 1787',
        'Congress set rules for turning the land north of the Ohio River into new states. It banned slavery in that territory.',
        null),
      ev(4, 1787, null, 'Constitution signed', 'Government', 'September 17, 1787',
        'Delegates meeting in Philadelphia signed a new Constitution. It set up a stronger national government with a Congress, a president and courts.',
        at('Philadelphia, Pennsylvania', 39.95, -75.17)),
      ev(5, 1789, null, 'Washington becomes president', 'Government', 'April 30, 1789',
        'George Washington took the oath of office in New York City, then the national capital. The new government under the Constitution began its work.',
        NYC()),
      ev(6, 1791, null, 'Bill of Rights ratified', 'Rights and courts', 'December 15, 1791',
        'The first ten amendments to the Constitution protect freedoms such as speech, religion and the press, and the right to a fair trial.',
        null),
      ev(7, 1796, null, 'Washington’s Farewell Address', 'Government', 'September 19, 1796',
        'Washington announced that he would not run for a third term. He warned against bitter political parties and close ties with foreign nations.',
        null),
      ev(8, 1801, null, 'Jefferson takes office', 'Government', 'March 4, 1801',
        'After the election of 1800, Thomas Jefferson became president. Power passed peacefully from one political party to another.',
        DC()),
      ev(9, 1803, null, 'Marbury v. Madison', 'Rights and courts', 'February 24, 1803',
        'The Supreme Court ruled that it could strike down laws that go against the Constitution. This power is called judicial review.',
        DC()),
      ev(10, 1803, null, 'Louisiana Purchase', 'Expansion', 'April 30, 1803',
        'The United States bought Louisiana from France for about 15 million dollars. The purchase doubled the size of the country, on land where many Native nations lived.',
        at('New Orleans, Louisiana', 29.95, -90.07)),
      ev(11, 1812, 1815, 'War of 1812', 'War and conflict', '1812 to 1815',
        'The United States fought Britain over trade, the forced service of American sailors in the British navy, and fighting on the frontier. The war ended in a draw, but it boosted national pride.',
        null),
      ev(12, 1820, null, 'Missouri Compromise', 'Expansion', 'March 1820',
        'Congress let Missouri join as a slave state and Maine as a free state, and banned slavery in the rest of the Louisiana Purchase north of the 36°30′ line. The debate showed how deeply slavery divided the country.',
        null)
    ]);
  }

  function westwardExpansion() {
    return timeline('Westward Expansion', 'Westward Expansion: When and Where', [
      ['Exploration and removal', 1804, 1840, SAND],
      ['Expansion to the Pacific', 1841, 1865, SAGE],
      ['Railroads and reservations', 1866, 1890, LILAC]
    ], [
      ev(1, 1804, 1806, 'Lewis and Clark expedition', 'Exploration', '1804 to 1806',
        'Meriwether Lewis and William Clark led a group from St. Louis to the Pacific Ocean and back. Sacagawea, a Shoshone woman who traveled with them from 1805, helped as an interpreter, and they met many Native nations.',
        at('St. Louis, Missouri', 38.63, -90.20)),
      ev(2, 1830, null, 'Indian Removal Act', 'Laws and ideas', 'May 28, 1830',
        'Congress passed a law letting the president trade lands west of the Mississippi River for Native homelands in the East. Many Native nations did not want to leave, and many were forced to go.',
        null),
      ev(3, 1838, 1839, 'Trail of Tears', 'Native nations', '1838 to 1839',
        'The U.S. Army forced about 16,000 Cherokee people from their homes in the Southeast to Indian Territory, in what is now Oklahoma. Thousands died on the way from cold, hunger and disease.',
        null),
      ev(4, 1843, null, 'Oregon Trail wagon trains', 'Settlement', '1843',
        'In 1843 about 1,000 people in covered wagons set out from Missouri for Oregon in the “Great Migration.” Over the next 25 years hundreds of thousands used the trail and its branches.',
        at('Independence, Missouri', 39.09, -94.42)),
      ev(5, 1845, null, 'Manifest Destiny', 'Laws and ideas', '1845',
        'A writer, John O’Sullivan, used the phrase “Manifest Destiny” for the belief that the United States was meant to spread across North America. Many Americans agreed, though people already living there did not.',
        null),
      ev(6, 1846, 1848, 'Mexican-American War', 'War and conflict', '1846 to 1848',
        'The United States and Mexico fought after a dispute over Texas and its border. In the Treaty of Guadalupe Hidalgo, Mexico gave up California and much of the Southwest.',
        null),
      ev(7, 1848, null, 'Gold found in California', 'Settlement', 'January 24, 1848',
        'James Marshall found gold at Sutter’s Mill. About 300,000 people came to California in the next few years, from the United States and many other countries.',
        at('Coloma, California', 38.80, -120.89)),
      ev(8, 1862, null, 'Homestead Act', 'Laws and ideas', 'May 20, 1862',
        'Settlers could claim 160 acres of public land for a small filing fee by living on it and farming it for five years. Much of that land had been home to Native nations.',
        null),
      ev(9, 1869, null, 'Transcontinental railroad completed', 'Settlement', 'May 10, 1869',
        'Two railroad lines met at Promontory Summit, Utah, where a ceremonial golden spike marked the joining. A trip across the country, once months by wagon, now took about a week.',
        at('Promontory Summit, Utah', 41.62, -112.55)),
      ev(10, 1876, null, 'Battle of the Little Bighorn', 'War and conflict', 'June 25 to 26, 1876',
        'Lakota, Cheyenne and Arapaho warriors defeated part of the U.S. Army’s 7th Cavalry, led by George Custer, in Montana. The Army then pushed harder to move Native nations onto reservations.',
        at('Little Bighorn Battlefield, Montana', 45.57, -107.43)),
      ev(11, 1887, null, 'Dawes Act', 'Laws and ideas', 'February 8, 1887',
        'Congress divided reservation land into small plots for individual Native families and opened the rest to settlers. Native nations lost about 90 million acres by 1934.',
        null),
      ev(12, 1890, null, 'Wounded Knee Massacre', 'Native nations', 'December 29, 1890',
        'U.S. soldiers killed about 250 to 300 Lakota men, women and children at Wounded Knee Creek in South Dakota. It is often seen as the end of the wars between the U.S. Army and Native nations on the Plains.',
        at('Wounded Knee, South Dakota', 43.14, -102.36))
    ]);
  }

  function progressiveWWI() {
    return timeline('Progressive Era and World War I', 'The Progressive Era and World War I: When and Where', [
      ['Progressive reforms', 1890, 1913, SAND],
      ['World War I era', 1914, 1920, SAGE]
    ], [
      ev(1, 1890, null, 'How the Other Half Lives', 'Reform', '1890',
        'Jacob Riis, a reporter and photographer, showed middle-class readers how families lived in crowded New York tenements. His book helped push for housing reform.',
        NYC()),
      ev(2, 1901, null, 'Theodore Roosevelt becomes president', 'Government and voting', 'September 14, 1901',
        'After President McKinley died, Roosevelt took office at age 42. He challenged powerful business monopolies called trusts and protected millions of acres of public land.',
        at('Buffalo, New York', 42.89, -78.88)),
      ev(3, 1906, null, 'The Jungle and food safety laws', 'Reform', '1906',
        'Upton Sinclair’s novel about Chicago meatpacking shocked readers. Congress soon passed the Meat Inspection Act and the Pure Food and Drug Act.',
        at('Chicago, Illinois', 41.88, -87.63)),
      ev(4, 1909, null, 'NAACP founded', 'Reform', '1909',
        'Black and white reformers formed the National Association for the Advancement of Colored People in New York City. It fought segregation and racial violence through the courts and public pressure.',
        NYC()),
      ev(5, 1913, null, '17th Amendment ratified', 'Government and voting', 'April 8, 1913',
        'Voters, not state legislatures, would now elect U.S. senators directly. It was one of several Progressive Era changes meant to give citizens more say.',
        null),
      ev(6, 1914, null, 'War begins in Europe', 'World War I', 'July 28, 1914',
        'Austria-Hungary declared war on Serbia, and allies on both sides were soon pulled in. The United States declared itself neutral.',
        null),
      ev(7, 1915, null, 'Lusitania sunk', 'World War I', 'May 7, 1915',
        'A German submarine sank the British ship Lusitania off Ireland. Nearly 1,200 people died, including 128 Americans, and many Americans turned against Germany.',
        null),
      ev(8, 1917, null, 'United States enters World War I', 'World War I', 'April 6, 1917',
        'Congress declared war on Germany after German submarines sank U.S. ships and the Zimmermann Telegram was revealed. President Wilson had asked Congress to fight so the world could be made safe for democracy.',
        DC()),
      ev(9, 1918, null, 'Armistice ends the fighting', 'World War I', 'November 11, 1918',
        'Germany signed an armistice with the Allies in France, and the fighting stopped at 11 o’clock in the morning. About 116,000 Americans had died in the war.',
        null),
      ev(10, 1918, 1919, 'Influenza pandemic', 'Home front', '1918 to 1919',
        'A deadly flu spread around the world, including through crowded army camps and cities. About 675,000 Americans died, far more than died in the war.',
        null),
      ev(11, 1919, null, '18th Amendment ratified', 'Reform', 'January 16, 1919',
        'After decades of work by temperance reformers, the Constitution banned making, selling and transporting alcohol. Prohibition took effect in January 1920 and lasted until 1933.',
        null),
      ev(12, 1920, null, '19th Amendment ratified', 'Government and voting', 'August 18, 1920',
        'Tennessee became the 36th state to approve the amendment, which gave women the right to vote across the country. Many Black women in the South were still kept from voting.',
        at('Nashville, Tennessee', 36.16, -86.78))
    ]);
  }

  function depressionNewDeal() {
    return timeline('Depression and New Deal', 'The Great Depression and the New Deal: When and Where', [
      ['Crash and depression', 1929, 1932, SAND],
      ['New Deal', 1933, 1938, SAGE],
      ['Road to war', 1939, 1941, LILAC]
    ], [
      ev(1, 1929, null, 'Stock market crash', 'Hard times', 'October 29, 1929',
        'Stock prices on Wall Street collapsed on “Black Tuesday,” wiping out the savings of many investors. The crash came at the start of the Great Depression.',
        NYC()),
      ev(2, 1932, null, 'Roosevelt elected president', 'Government', 'November 8, 1932',
        'Franklin D. Roosevelt won in a landslide after promising a “new deal” for Americans. Nearly one worker in four had no job.',
        null),
      ev(3, 1933, null, 'The First Hundred Days', 'Government', 'March to June 1933',
        'In Roosevelt’s first months, Congress passed laws to reopen banks, insure savings and give jobs to young men in the Civilian Conservation Corps.',
        DC()),
      ev(4, 1933, null, 'Tennessee Valley Authority', 'Government', 'May 18, 1933',
        'The government created the TVA to build dams along the Tennessee River. They controlled floods and brought electricity to many rural homes for the first time.',
        at('Knoxville, Tennessee', 35.96, -83.92)),
      ev(5, 1935, null, 'Black Sunday dust storm', 'Hard times', 'April 14, 1935',
        'A huge dust storm blackened the sky across the Southern Plains. Drought and plowed-up grassland had turned farmland to dust, and many families left the region.',
        null),
      ev(6, 1935, null, 'Social Security Act', 'Laws', 'August 14, 1935',
        'Roosevelt signed a law that set up retirement pensions for workers aged 65 and older, payments to people who lost their jobs and help for families in need.',
        DC()),
      ev(7, 1937, null, 'Roosevelt’s Supreme Court plan', 'Government', 'February 5, 1937',
        'Roosevelt asked Congress to add more justices to the Supreme Court after it struck down New Deal laws. Congress refused, but the Court soon began upholding the laws.',
        DC()),
      ev(8, 1938, null, 'Fair Labor Standards Act', 'Laws', 'June 25, 1938',
        'The law set the first national minimum wage, 25 cents an hour, and required overtime pay after 44 hours a week, lowered to 40 by 1940. It also limited child labor.',
        null),
      ev(9, 1939, null, 'The Grapes of Wrath', 'Hard times', 'April 14, 1939',
        'John Steinbeck’s novel followed a family forced off its Oklahoma farm and traveling to California in search of work. It made many readers think about the families who left the Dust Bowl.',
        null),
      ev(10, 1939, null, 'World War II begins in Europe', 'World events', 'September 1, 1939',
        'Germany invaded Poland, and Britain and France declared war on Germany. The United States stayed out of the fighting but began to build up its army and navy.',
        null),
      ev(11, 1941, null, 'Lend-Lease Act', 'World events', 'March 11, 1941',
        'Congress let the president send weapons and supplies to Britain and other nations fighting Germany. The United States was helping the war effort without yet joining it.',
        null),
      ev(12, 1941, null, 'Attack on Pearl Harbor', 'World events', 'December 7, 1941',
        'Japan attacked the U.S. naval base at Pearl Harbor, Hawaii. The United States entered World War II the next day.',
        null)
    ]);
  }

  function coldWar() {
    return timeline('Cold War', 'The Cold War: When and Where', [
      ['Early Cold War', 1947, 1962, SAND],
      ['Vietnam and détente', 1963, 1979, SAGE],
      ['Final decade', 1980, 1991, LILAC]
    ], [
      ev(1, 1947, null, 'Truman Doctrine', 'Policy and treaties', 'March 12, 1947',
        'President Harry Truman asked Congress for aid to Greece and Turkey and promised to help nations resisting communist takeover. It became a key part of the policy called containment.',
        null),
      ev(2, 1948, 1949, 'Berlin Airlift', 'Crises', 'June 1948 to May 1949',
        'The Soviet Union blocked road and rail routes into West Berlin. The United States and Britain flew in food and fuel for almost a year until the blockade ended.',
        BERLIN()),
      ev(3, 1950, 1953, 'Korean War', 'Wars', '1950 to 1953',
        'North Korea, backed by the Soviet Union, invaded South Korea. A U.S.-led United Nations force defended the South, China sent troops to aid the North, and the war ended in a cease-fire.',
        null),
      ev(4, 1957, null, 'Sputnik launched', 'Space race', 'October 4, 1957',
        'The Soviet Union launched Sputnik, the first artificial satellite. Many Americans feared falling behind, and the United States put new money into science education and space.',
        null),
      ev(5, 1961, null, 'Berlin Wall built', 'Crises', 'August 13, 1961',
        'East Germany closed the border in Berlin and built a wall to stop its people from leaving for the West. The wall divided the city for 28 years.',
        BERLIN()),
      ev(6, 1962, null, 'Cuban Missile Crisis', 'Crises', 'October 1962',
        'The United States found Soviet nuclear missiles in Cuba, and President Kennedy ordered a naval blockade. After 13 tense days, the Soviets agreed to remove them, and the U.S. promised not to invade Cuba.',
        null),
      ev(7, 1965, 1973, 'US combat in Vietnam', 'Wars', '1965 to 1973',
        'The United States sent combat troops to help South Vietnam fight communist North Vietnam. The war divided Americans, and the last U.S. combat troops left in 1973.',
        null),
      ev(8, 1969, null, 'First landing on the Moon', 'Space race', 'July 20, 1969',
        'Apollo 11 astronauts Neil Armstrong and Buzz Aldrin walked on the Moon. Many Americans saw it as winning the space race that began with Sputnik.',
        null),
      ev(9, 1972, null, 'SALT I signed in Moscow', 'Policy and treaties', 'May 26, 1972',
        'President Nixon and Soviet leader Leonid Brezhnev signed the first agreements limiting their nuclear missiles. They were part of a period of eased tensions called détente.',
        MOSCOW()),
      ev(10, 1987, null, 'INF Treaty signed', 'Policy and treaties', 'December 8, 1987',
        'President Reagan and Soviet leader Mikhail Gorbachev signed a treaty that eliminated a whole class of nuclear missiles, including those aimed across Europe.',
        null),
      ev(11, 1989, null, 'Berlin Wall falls', 'The end of the Cold War', 'November 9, 1989',
        'East Germany opened its border after weeks of protests, and crowds began taking down the wall. Germany was reunited the next year.',
        BERLIN()),
      ev(12, 1991, null, 'Soviet Union ends', 'The end of the Cold War', 'December 26, 1991',
        'The Soviet Union formally dissolved and split into fifteen independent countries. The Cold War, which began after World War II, was over.',
        MOSCOW())
    ]);
  }

  starters.register([
    { key: 'colonialAmerica', title: 'Colonial America', blurb: 'Jamestown to the Proclamation of 1763, 1607 to 1763.', build: colonialAmerica },
    { key: 'earlyRepublic', title: 'Early Republic', blurb: 'The Articles of Confederation to the Missouri Compromise, 1781 to 1820.', build: earlyRepublic },
    { key: 'westwardExpansion', title: 'Westward Expansion', blurb: 'Lewis and Clark to Wounded Knee, 1804 to 1890.', build: westwardExpansion },
    { key: 'progressiveWWI', title: 'Progressive Era and World War I', blurb: 'Tenement reform to the 19th Amendment, 1890 to 1920.', build: progressiveWWI },
    { key: 'depressionNewDeal', title: 'Depression and New Deal', blurb: 'The 1929 crash to Pearl Harbor, 1929 to 1941.', build: depressionNewDeal },
    { key: 'coldWar', title: 'Cold War', blurb: 'The Truman Doctrine to the end of the Soviet Union, 1947 to 1991.', build: coldWar }
  ]);
})(window);
