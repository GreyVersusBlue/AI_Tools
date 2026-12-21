/* Timeline Builder — starter pack 2: six US timelines (AI-450) and six world timelines (AI-451) (wishlist WH04).

   Adds twelve finished timelines to the Starter menu through
   TimelineStarters.register(), after the ten in tlb-starters.js (which keep
   their order and keys). Load this file right after tlb-starters.js. Part 1 is
   the six US timelines; part 2 (AI-451, below them) is the six world ones:
   Islamic Golden Age, West African Kingdoms, Mesoamerica and the Andes,
   Imperial China, Renaissance and Reformation, Decolonization.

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

   The world six keep one region each as well: the Islamic world (Medina to
   Córdoba), the Sahel, Mesoamerica and Peru, China, Europe and Africa.
   Places near another pin carry none (Teotihuacan beside Tenochtitlan,
   Machu Picchu beside Cuzco, Worms beside Mainz, Xianyang beside Chang’an).
   The decolonization map is Africa plus two Asian pins (New Delhi, Bandung),
   so it opens wide; Indonesia’s recognition carries none, being near Bandung.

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

  /* ── Part 2 (AI-451): the six world timelines ─────────────────────────── */

  function islamicGoldenAge() {
    return timeline('Islamic Golden Age', 'The Islamic Golden Age: When and Where', [
      ['Rise of Islam', 622, 750, SAND],
      ['Abbasid golden age', 750, 1000, SAGE],
      ['Later Abbasid years', 1000, 1258, LILAC]
    ], [
      ev(1, 622, null, 'The Hijra to Medina', 'Religion', '622',
        'Muhammad and his followers moved from Mecca to Medina, where he became the leader of a growing community. Year 1 of the Islamic calendar counts from this move.',
        at('Medina, Saudi Arabia', 24.47, 39.61)),
      ev(2, 661, null, 'Umayyad caliphate begins', 'Rulers and cities', '661',
        'Muawiya became caliph and made Damascus his capital. The Umayyads ruled an empire that would reach from Spain to Central Asia.',
        at('Damascus, Syria', 33.51, 36.29)),
      ev(3, 711, null, 'Muslim armies enter Spain', 'War', '711',
        'An army led by Tariq ibn Ziyad crossed from North Africa into Spain. Within a few years most of the Iberian Peninsula was under Muslim rule and was called al-Andalus.',
        null),
      ev(4, 750, null, 'Abbasids take power', 'Rulers and cities', '750',
        'The Abbasid family overthrew the Umayyads and took over the caliphate. They moved the center of power east, from Syria to Iraq, closer to Persia.',
        null),
      ev(5, 762, null, 'Baghdad founded', 'Rulers and cities', '762',
        'Caliph al-Mansur founded Baghdad as the Abbasid capital. Its place on the Tigris River helped it grow into one of the largest cities in the world.',
        at('Baghdad, Iraq', 33.31, 44.36)),
      ev(6, 820, null, 'Al-Khwarizmi writes on algebra', 'Learning', 'about 820',
        'Al-Khwarizmi, a scholar in Baghdad, wrote a book on solving equations. The word algebra comes from al-jabr in its title, and algorithm comes from his name.',
        at('Baghdad, Iraq', 33.31, 44.36)),
      ev(7, 830, null, 'House of Wisdom', 'Learning', 'about 830',
        'Under Caliph al-Mamun, scholars in Baghdad gathered books and translated Greek, Persian and Indian works into Arabic. Their work added new ideas in math, medicine and astronomy.',
        at('Baghdad, Iraq', 33.31, 44.36)),
      ev(8, 929, null, 'Caliphate of Córdoba', 'Rulers and cities', '929',
        'Abd al-Rahman III declared himself caliph and ruled Muslim Spain from Córdoba. Its libraries and schools drew scholars from many lands.',
        at('Córdoba, Spain', 37.88, -4.78)),
      ev(9, 970, null, 'Al-Azhar founded in Cairo', 'Learning', 'about 970',
        'The Fatimid rulers of Egypt built the al-Azhar mosque in their new capital, Cairo. It grew into a school, and it is still a center of learning today.',
        at('Cairo, Egypt', 30.04, 31.24)),
      ev(10, 1011, 1021, 'Ibn al-Haytham’s Book of Optics', 'Learning', '1011 to 1021',
        'In Cairo, Ibn al-Haytham wrote the Book of Optics. He used experiments to show that we see when light from objects enters the eye.',
        at('Cairo, Egypt', 30.04, 31.24)),
      ev(11, 1025, null, 'Ibn Sina’s Canon of Medicine', 'Learning', 'about 1025',
        'The Persian physician Ibn Sina, called Avicenna in Europe, finished The Canon of Medicine. European medical schools used it for hundreds of years.',
        null),
      ev(12, 1258, null, 'Mongols capture Baghdad', 'War', 'February 1258',
        'A Mongol army led by Hulagu took Baghdad after a siege and ended Abbasid rule there. The city was badly damaged, and many of its books were lost.',
        at('Baghdad, Iraq', 33.31, 44.36))
    ]);
  }

  function westAfricanKingdoms() {
    return timeline('West African Kingdoms', 'West African Kingdoms: When and Where', [
      ['Ghana', 300, 1100, SAND],
      ['Mali', 1235, 1430, SAGE],
      ['Songhai', 1464, 1591, LILAC]
    ], [
      ev(1, 300, null, 'Kingdom of Ghana begins', 'Kingdoms', 'about 300 (traditional date)',
        'The kingdom of Ghana, also called Wagadu, grew rich on the gold and salt trade. It lay in what is now Mauritania and Mali, far north of the modern country of Ghana.',
        at('Koumbi Saleh, Mauritania', 15.77, -7.97)),
      ev(2, 1068, null, 'Al-Bakri describes Ghana', 'Trade and travel', '1068',
        'The geographer al-Bakri, writing in Spain, described Ghana’s capital and its king, who taxed the gold and salt that merchants brought in.',
        at('Koumbi Saleh, Mauritania', 15.77, -7.97)),
      ev(3, 1100, null, 'Ghana’s power fades', 'Kingdoms', 'about 1100',
        'Ghana lost power as trade routes shifted and rivals grew stronger. Historians still debate the causes.',
        null),
      ev(4, 1235, null, 'Sundiata founds Mali', 'Kingdoms', 'about 1235',
        'Oral histories tell how Sundiata Keita won the Battle of Kirina and founded the Mali Empire. Griots, West African storytellers, still tell his story.',
        null),
      ev(5, 1324, null, 'Mansa Musa’s pilgrimage', 'Trade and travel', '1324',
        'Mansa Musa of Mali traveled to Mecca with a huge caravan. He gave away so much gold along the way, especially in Cairo, that the price of gold in Cairo stayed low for years.',
        null),
      ev(6, 1327, null, 'Djinguereber Mosque built', 'Culture and learning', 'about 1327',
        'Back from Mecca, Mansa Musa brought builders and scholars to Timbuktu. The Djinguereber Mosque, begun there about 1327, has been rebuilt many times and is still in use.',
        at('Timbuktu, Mali', 16.77, -3.00)),
      ev(7, 1352, 1353, 'Ibn Battuta visits Mali', 'Trade and travel', '1352 to 1353',
        'Ibn Battuta, a traveler from Morocco, stayed at Mali’s capital for about eight months. He praised its safe roads and respect for justice, and he criticized some customs.',
        null),
      ev(8, 1468, null, 'Songhai takes Timbuktu', 'Kingdoms', '1468',
        'Sunni Ali, ruler of Songhai, captured Timbuktu from the Tuareg and built Songhai into a growing empire. He later took the trading city of Djenné.',
        at('Timbuktu, Mali', 16.77, -3.00)),
      ev(9, 1493, null, 'Askia Muhammad takes power', 'Kingdoms', '1493',
        'Askia Muhammad seized the Songhai throne and ruled from Gao. He organized the empire into provinces and supported scholars and schools.',
        at('Gao, Mali', 16.27, -0.05)),
      ev(10, 1510, null, 'Leo Africanus visits Timbuktu', 'Culture and learning', 'about 1510',
        'The traveler Leo Africanus, born in Spain and raised in Morocco, wrote about Timbuktu’s judges, scholars and book trade. Books, he said, earned merchants more profit than any other goods.',
        at('Timbuktu, Mali', 16.77, -3.00)),
      ev(11, 1591, null, 'Battle of Tondibi', 'War', 'March 1591',
        'A Moroccan army with guns and cannon defeated the Songhai army at Tondibi, near Gao. Songhai broke apart into smaller states afterward.',
        null)
    ]);
  }

  function mesoamericaAndes() {
    return timeline('Mesoamerica and the Andes', 'Mesoamerica and the Andes: When and Where', [
      ['Early civilizations', -1200, 200, SAND],
      ['Classic period', 250, 900, SAGE],
      ['Aztec and Inca', 1300, 1533, LILAC]
    ], [
      ev(1, -1200, null, 'Olmec civilization', 'Mesoamerica', 'about 1200 BCE',
        'The Olmec built the first large towns and ceremonial centers in Mesoamerica, on the Gulf Coast of Mexico. They carved giant stone heads, and later peoples borrowed many of their ideas.',
        at('San Lorenzo, Mexico', 17.73, -94.75)),
      ev(2, -900, null, 'Chavín temple center', 'The Andes', 'about 900 BCE',
        'The Chavín people built a ceremonial center in the Andes mountains of Peru, with stone temples and carvings. Its art and religion spread across the region.',
        at('Chavín de Huántar, Peru', -9.59, -77.18)),
      ev(3, 250, null, 'Classic Maya cities', 'Mesoamerica', 'about 250 CE',
        'In the Maya Classic period, city-states such as Tikal built tall pyramids, carved hieroglyph texts and tracked time with a detailed calendar.',
        at('Tikal, Guatemala', 17.22, -89.62)),
      ev(4, 450, null, 'Teotihuacan', 'Mesoamerica', 'about 450 CE',
        'Teotihuacan, near today’s Mexico City, was one of the largest cities in the world, with perhaps 100,000 people. Its Pyramid of the Sun still towers over the site.',
        null),
      ev(5, 900, null, 'Southern Maya decline', 'Mesoamerica', 'about 900 CE',
        'Many Maya cities in the southern lowlands, including Tikal, slowly emptied. Drought, war and strain on the land likely played a part, but Maya people stayed and still live there today.',
        at('Tikal, Guatemala', 17.22, -89.62)),
      ev(6, 1325, null, 'Tenochtitlan founded', 'Mesoamerica', '1325 (traditional date)',
        'By tradition, the Mexica, called Aztecs today, built their capital on an island in Lake Texcoco. It grew into one of the largest cities in the world.',
        at('Tenochtitlan (Mexico City), Mexico', 19.43, -99.13)),
      ev(7, 1428, null, 'Triple Alliance forms', 'Mesoamerica', '1428',
        'Tenochtitlan, Texcoco and Tlacopan joined to form the Triple Alliance. It became the Aztec Empire, which collected tribute from cities across central Mexico.',
        at('Tenochtitlan (Mexico City), Mexico', 19.43, -99.13)),
      ev(8, 1438, null, 'Inca expansion begins', 'The Andes', 'about 1438',
        'Pachacuti became ruler of the Inca at Cuzco and began to grow a small kingdom into a large empire. The Inca called it Tawantinsuyu, “the four parts together.”',
        at('Cuzco, Peru', -13.52, -71.97)),
      ev(9, 1450, null, 'Machu Picchu built', 'The Andes', 'about 1450',
        'The Inca built Machu Picchu, a mountain estate for their ruler, in the Andes near Cuzco. Its stone walls, fitted together without mortar, have lasted for centuries.',
        null),
      ev(10, 1519, null, 'Cortés in Tenochtitlan', 'Spanish arrival', 'November 8, 1519',
        'Hernán Cortés and about 400 Spanish soldiers, with many Indigenous allies, entered Tenochtitlan. The ruler Moctezuma II received them as guests.',
        at('Tenochtitlan (Mexico City), Mexico', 19.43, -99.13)),
      ev(11, 1521, null, 'Tenochtitlan falls', 'Spanish arrival', 'August 13, 1521',
        'After a siege of about three months, Tenochtitlan fell to Cortés and his Indigenous allies. Smallpox, brought by Europeans, had already killed many people in the city.',
        at('Tenochtitlan (Mexico City), Mexico', 19.43, -99.13)),
      ev(12, 1533, null, 'Spanish enter Cuzco', 'Spanish arrival', 'November 1533',
        'Spanish forces under Francisco Pizarro entered Cuzco, the Inca capital, a year after capturing the emperor Atahualpa. Spain took control, but Inca rulers held out at Vilcabamba until 1572.',
        at('Cuzco, Peru', -13.52, -71.97))
    ]);
  }

  function imperialChina() {
    return timeline('Imperial China', 'Imperial China: When and Where', [
      ['Qin and Han', -221, 220, SAND],
      ['Tang and Song', 618, 1279, SAGE],
      ['Yuan and Ming', 1279, 1644, LILAC],
      ['Qing', 1644, 1912, SAND]
    ], [
      ev(1, -221, null, 'Qin unifies China', 'Dynasties', '221 BCE',
        'King Zheng of Qin conquered the last rival states and called himself Qin Shi Huang, the First Emperor. He set one system of writing, money and measures across the empire.',
        null),
      ev(2, -202, null, 'Han dynasty begins', 'Dynasties', '202 BCE',
        'Liu Bang, a rebel leader of humble birth, founded the Han dynasty with its capital at Chang’an. Han rulers later used Confucian teaching to train officials, and the dynasty lasted about 400 years.',
        at('Chang’an (Xi’an), China', 34.27, 108.93)),
      ev(3, 105, null, 'Cai Lun and paper', 'Inventions', '105 CE (traditional date)',
        'The court official Cai Lun reported a new way of making paper from bark, rags and old fishing nets. Paper had been used earlier, but his method made it cheaper and better.',
        at('Luoyang, China', 34.62, 112.45)),
      ev(4, 618, null, 'Tang dynasty begins', 'Dynasties', '618 CE',
        'Li Yuan took the throne and founded the Tang dynasty, with its capital at Chang’an. Under the Tang, China had a large empire, busy trade along the Silk Road and a golden age of poetry.',
        at('Chang’an (Xi’an), China', 34.27, 108.93)),
      ev(5, 960, null, 'Song dynasty begins', 'Dynasties', '960 CE',
        'Zhao Kuangyin, a general, became emperor and founded the Song dynasty with its capital at Kaifeng. Song China had growing cities, a large trade economy and many inventions.',
        at('Kaifeng, China', 34.80, 114.31)),
      ev(6, 1040, null, 'Movable type invented', 'Inventions', 'about 1040',
        'Bi Sheng carved characters on separate clay pieces that could be arranged to print a page and then used again. Movable type came about 400 years before Gutenberg’s press in Europe.',
        null),
      ev(7, 1271, null, 'Yuan dynasty begins', 'Dynasties', '1271',
        'Kublai Khan, a Mongol ruler, named his empire Yuan and ruled from Dadu, today’s Beijing. By 1279 his armies had conquered all of China.',
        at('Beijing, China', 39.90, 116.41)),
      ev(8, 1368, null, 'Ming dynasty begins', 'Dynasties', '1368',
        'Zhu Yuanzhang, a rebel leader from a poor family, drove the Mongols out and became the Hongwu Emperor of the Ming dynasty. His capital was Nanjing.',
        at('Nanjing, China', 32.06, 118.80)),
      ev(9, 1405, 1433, 'Zheng He’s voyages', 'Exploration', '1405 to 1433',
        'Admiral Zheng He led seven voyages of the Ming treasure fleet to Southeast Asia, India, Arabia and East Africa. His largest ships were huge, though historians debate just how big they were.',
        null),
      ev(10, 1644, null, 'Qing dynasty takes Beijing', 'Dynasties', '1644',
        'After rebels took Beijing and the last Ming emperor died, Manchu forces from the northeast entered the city. Their Qing dynasty, founded in 1636, began to rule China and was its last imperial dynasty.',
        at('Beijing, China', 39.90, 116.41)),
      ev(11, 1839, 1842, 'First Opium War', 'Foreign pressure', '1839 to 1842',
        'Britain and China fought a war after China tried to stop British merchants from selling opium there. China lost and signed the Treaty of Nanjing, which gave Britain Hong Kong and opened more ports to trade.',
        at('Nanjing, China', 32.06, 118.80)),
      ev(12, 1912, null, 'Last emperor steps down', 'Dynasties', 'February 12, 1912',
        'The child emperor Puyi gave up the throne, ending more than 2,000 years of imperial rule. The Republic of China, declared on January 1, 1912, now governed the country.',
        at('Beijing, China', 39.90, 116.41))
    ]);
  }

  function renaissanceReformation() {
    return timeline('Renaissance and Reformation', 'The Renaissance and Reformation: When and Where', [
      ['Renaissance begins', 1400, 1517, SAND],
      ['Reformation', 1517, 1555, SAGE],
      ['Wars of religion', 1555, 1648, LILAC]
    ], [
      ev(1, 1400, null, 'Renaissance begins in Florence', 'Art and ideas', 'about 1400',
        'Wealthy Florentine families such as the Medici paid for art, buildings and scholarship. Scholars and artists took a new interest in the learning of ancient Greece and Rome.',
        at('Florence, Italy', 43.77, 11.25)),
      ev(2, 1450, null, 'Gutenberg’s printing press', 'Printing and science', 'about 1450',
        'Johannes Gutenberg printed books with movable metal type and a press in Mainz. Books became cheaper, and ideas spread faster across Europe.',
        at('Mainz, Germany', 49.98, 8.27)),
      ev(3, 1453, null, 'Constantinople falls', 'War and politics', 'May 29, 1453',
        'Ottoman forces led by Sultan Mehmed II captured Constantinople, ending the Byzantine Empire. Some Greek scholars moved to Italy, bringing old manuscripts with them.',
        null),
      ev(4, 1495, 1498, 'Leonardo paints The Last Supper', 'Art and ideas', '1495 to 1498',
        'Leonardo da Vinci painted The Last Supper on a monastery wall in Milan. He used perspective and careful study of people to make the scene feel real.',
        at('Milan, Italy', 45.46, 9.19)),
      ev(5, 1508, 1512, 'Sistine Chapel ceiling', 'Art and ideas', '1508 to 1512',
        'Michelangelo painted the ceiling of the Sistine Chapel in Rome for Pope Julius II. Its scenes from the Book of Genesis are among the most famous paintings in the world.',
        at('Vatican City', 41.90, 12.45)),
      ev(6, 1517, null, 'Ninety-Five Theses', 'Religion', 'October 31, 1517',
        'Martin Luther, a monk and professor, criticized the Church’s sale of indulgences in his Ninety-Five Theses. Tradition says he posted them on a church door in Wittenberg.',
        at('Wittenberg, Germany', 51.87, 12.65)),
      ev(7, 1521, null, 'Luther at the Diet of Worms', 'Religion', 'April 1521',
        'Luther refused to take back his writings before Emperor Charles V and the princes of the empire. He was declared an outlaw but was sheltered by a friendly prince.',
        null),
      ev(8, 1534, null, 'Act of Supremacy', 'Religion', 'November 1534',
        'Parliament made King Henry VIII the head of the Church of England, ending the pope’s authority there. Henry had wanted to end his marriage, which the pope would not allow.',
        at('London, England', 51.51, -0.13)),
      ev(9, 1543, null, 'Copernicus publishes his book', 'Printing and science', '1543',
        'Nicolaus Copernicus published a book arguing that Earth and the other planets circle the Sun. Most scholars at the time believed that the Sun and planets moved around Earth.',
        null),
      ev(10, 1545, null, 'Council of Trent opens', 'Religion', 'December 13, 1545',
        'Catholic bishops and church leaders met at Trent, on and off for almost 20 years, to answer the Protestant challenge. They reaffirmed Catholic teachings and reformed some church practices.',
        at('Trent, Italy', 46.07, 11.12)),
      ev(11, 1618, null, 'Thirty Years’ War begins', 'War and politics', 'May 23, 1618',
        'Protestant nobles threw two royal officials and their secretary from a castle window in Prague, protesting Catholic Habsburg rule. The revolt that followed began the Thirty Years’ War.',
        at('Prague, Czech Republic', 50.08, 14.44)),
      ev(12, 1648, null, 'Peace of Westphalia', 'War and politics', 'October 24, 1648',
        'Treaties signed in Münster and Osnabrück ended the Thirty Years’ War, in which millions had died, many from hunger and disease. They are often seen as the start of a Europe of independent states.',
        at('Münster, Germany', 51.96, 7.63))
    ]);
  }

  function decolonization() {
    return timeline('Decolonization', 'Decolonization: When and Where', [
      ['Asia', 1947, 1955, SAND],
      ['Wave across Africa', 1956, 1968, SAGE],
      ['Southern Africa', 1974, 1994, LILAC]
    ], [
      ev(1, 1947, null, 'India and Pakistan become independent', 'Asia', 'August 14 to 15, 1947',
        'Britain ended its rule in South Asia and created two new countries, India and Pakistan. Millions of people moved across the new borders, and many died in the violence and hardship that followed.',
        at('New Delhi, India', 28.61, 77.21)),
      ev(2, 1949, null, 'Indonesia is recognized', 'Asia', 'December 27, 1949',
        'After four years of fighting and talks, the Netherlands recognized Indonesia as an independent country. Indonesia had declared its independence in 1945.',
        null),
      ev(3, 1955, null, 'Bandung Conference', 'Working together', 'April 1955',
        'Leaders of 29 Asian and African countries met in Bandung, Indonesia. They called for an end to colonial rule and for the countries to work together.',
        at('Bandung, Indonesia', -6.92, 107.61)),
      ev(4, 1957, null, 'Ghana becomes independent', 'Africa', 'March 6, 1957',
        'Under Kwame Nkrumah, the Gold Coast became Ghana. It is often called the first colony in sub-Saharan Africa to win independence from European rule after World War II.',
        at('Accra, Ghana', 5.56, -0.20)),
      ev(5, 1960, null, 'Year of Africa', 'Africa', '1960',
        'In 1960, seventeen African colonies became independent countries, most of them from France. They included Nigeria, Senegal and the former Belgian Congo.',
        null),
      ev(6, 1962, null, 'Algeria becomes independent', 'Africa', 'July 5, 1962',
        'After nearly eight years of war, France agreed to Algerian independence, and Algerians voted for it. Many people on both sides died, and most of the French settlers left Algeria.',
        at('Algiers, Algeria', 36.75, 3.06)),
      ev(7, 1963, null, 'Organization of African Unity', 'Working together', 'May 25, 1963',
        'Leaders of thirty-two independent African countries founded the Organization of African Unity. They agreed to work together and to support countries still under colonial rule.',
        at('Addis Ababa, Ethiopia', 9.03, 38.74)),
      ev(8, 1963, null, 'Kenya becomes independent', 'Africa', 'December 12, 1963',
        'Kenya became independent from Britain after years of protest and the Mau Mau uprising. Jomo Kenyatta became its first prime minister.',
        at('Nairobi, Kenya', -1.29, 36.82)),
      ev(9, 1975, null, 'Angola and Mozambique become independent', 'Southern Africa', '1975',
        'After a revolution in Portugal in 1974, its colonies Angola and Mozambique became independent in 1975. Both countries then faced long civil wars.',
        null),
      ev(10, 1980, null, 'Zimbabwe becomes independent', 'Southern Africa', 'April 18, 1980',
        'After years of fighting and talks, Rhodesia, which a white minority government had ruled, became independent as Zimbabwe.',
        at('Harare, Zimbabwe', -17.83, 31.05)),
      ev(11, 1990, null, 'Namibia becomes independent', 'Southern Africa', 'March 21, 1990',
        'Namibia, which South Africa had ruled since World War I, became independent after years of struggle and a United Nations plan. It was one of the last colonies in Africa.',
        at('Windhoek, Namibia', -22.57, 17.08)),
      ev(12, 1994, null, 'South Africa’s first all-race election', 'Southern Africa', 'April 27, 1994',
        'In the first election open to adults of every race, South Africans chose a new government, marking the end of apartheid, the system of laws that kept people apart by race. Nelson Mandela became president.',
        at('Pretoria, South Africa', -25.75, 28.19))
    ]);
  }

  starters.register([
    { key: 'islamicGoldenAge', title: 'Islamic Golden Age', blurb: 'The Hijra to the fall of Baghdad, 622 to 1258.', build: islamicGoldenAge },
    { key: 'westAfricanKingdoms', title: 'West African Kingdoms', blurb: 'Ghana, Mali and Songhai, about 300 to 1591.', build: westAfricanKingdoms },
    { key: 'mesoamericaAndes', title: 'Mesoamerica and the Andes', blurb: 'The Olmec to Spanish Cuzco, about 1200 BCE to 1533 CE.', build: mesoamericaAndes },
    { key: 'imperialChina', title: 'Imperial China', blurb: 'The Qin to the last emperor, 221 BCE to 1912 CE.', build: imperialChina },
    { key: 'renaissanceReformation', title: 'Renaissance and Reformation', blurb: 'Florence to the Peace of Westphalia, about 1400 to 1648.', build: renaissanceReformation },
    { key: 'decolonization', title: 'Decolonization', blurb: 'India in 1947 to South Africa in 1994.', build: decolonization }
  ]);
})(window);
