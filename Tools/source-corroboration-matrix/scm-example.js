/* scm-example.js — ScmExample, the built-in worked examples of 093 Source
   Corroboration Matrix (H22): four sets of sources, each with a teacher key of
   sample judgments.

   Boston Massacre (AI-116), five sources. Sources A and B are the pair 028's
   corroboration example uses (Revere's engraving and the soldiers' side, here
   labeled a composite of their statements and defense testimony, since the
   accused could not testify); C, D and E add the town's pamphlet, Captain
   Preston's own account and John Adams's defense, so the grid has something
   to corroborate across. The one short quotation ("Facts are stubborn
   things") is John Adams's, 1770, public domain.

   Lexington Green, the Gulf of Tonkin and the Alamo (wishlist WH23, AI-401),
   five, five and four sources. The one short quotation ("Victory or Death") is
   Travis's, 1836, public domain. Modern works (the 2005 NSA study, the 1995
   meeting in Hanoi) are described and attributed, never quoted.

   Every description and judgment is original wording, paraphrased for
   classroom use. The facts were checked by a second model before shipping,
   and its corrections applied (AI-116 and AI-401, HISTORY.md).

   The key is sample judgments, not answers: a student who argues a
   different reliability from evidence is right to. It says a source "has a
   point of view"; it never calls one biased as a verdict.

     ScmExample.list()     [{ key, label }] for the example menu, Boston first.
     ScmExample.doc(key)   a fresh copy of that example's document (level
                           Academic, pre-fill the sources); with no key, the
                           Boston Massacre example; null for an unknown key. */
(function (root) {
  'use strict';

  var BOSTON = {
    name: 'Boston Massacre (example)',
    level: 'academic',
    prefill: 'sources',
    title: 'Why did the Boston Massacre have two stories?',
    intro: 'On the night of March 5, 1770, British soldiers fired into a crowd on King Street in Boston. Five colonists died. Use the five sources to decide what most likely happened.',
    rows: [
      {
        title: '"The Bloody Massacre" engraving',
        creator: 'Paul Revere, after a design by Henry Pelham',
        date: '1770',
        type: 'engraving',
        note: 'Shows a tidy line of soldiers firing on calm, unarmed colonists while an officer seems to give the order. A building is labeled "Butcher\'s Hall".',
        key: {
          purpose: 'To make colonists angry at the British soldiers and spread the Boston side of the story fast.',
          pov: 'Has a Patriot point of view: the soldiers are drawn as killers and the crowd as innocent.',
          reliability: 1,
          why: 'Made to persuade, not to record; some details, like the sign on the building, were added on purpose.',
          adds: 'How the shooting was shown to the public, and why so many people were outraged.',
          agrees: 'Agrees with C. Disagrees with B, D and E.'
        }
      },
      {
        title: 'British soldiers\' accounts of the shooting',
        creator: 'A composite of British soldiers\' statements and defense testimony (paraphrased for classroom use)',
        date: '1770',
        type: 'account (composite)',
        note: 'The soldiers say a crowd pressed in, shouted insults, threw ice and swung clubs, and someone who was not the captain shouted "fire". They believed their lives were in danger.',
        key: {
          purpose: 'To explain why the soldiers fired and to defend them against the charge of murder.',
          pov: 'Has the point of view of the soldiers, who could be blamed for the deaths.',
          reliability: 2,
          why: 'The soldiers were there, but they had a strong reason to make it look like they acted in self-defense.',
          adds: 'What it felt like to face the crowd: ice, clubs, insults and confusion about who said "fire".',
          agrees: 'Agrees with D and E. Disagrees with A and C.'
        }
      },
      {
        title: 'A Short Narrative of the Horrid Massacre in Boston',
        creator: 'A committee of the Town of Boston',
        date: '1770',
        type: 'pamphlet',
        note: 'A pamphlet the town published soon after the shooting, with many sworn statements from witnesses. It blames the soldiers and was sent to Britain.',
        key: {
          purpose: 'To put the town\'s version on record and reach readers in Britain before the army\'s version did.',
          pov: 'Has the point of view of Boston\'s town leaders, who opposed having troops in the city.',
          reliability: 2,
          why: 'It collects many eyewitness statements, but the committee chose and published the ones that supported the town.',
          adds: 'A large number of witness statements gathered within weeks of the event.',
          agrees: 'Agrees with A. Disagrees with B, D and E.'
        }
      },
      {
        title: 'Captain Thomas Preston\'s account',
        creator: 'Captain Thomas Preston, the British officer in command',
        date: '1770',
        type: 'written statement',
        note: 'Written while he was in jail awaiting trial and printed in London. He says he did not order his men to fire and stood in front of them, between the soldiers and the crowd.',
        key: {
          purpose: 'To clear his name before his trial and show he did not give the order to fire.',
          pov: 'Has the point of view of the officer in charge, who faced a charge of murder.',
          reliability: 2,
          why: 'He was at the scene, but he had the most to lose if people believed he ordered the shooting.',
          adds: 'The officer\'s own claim about the order to fire, from the one person who would know whether he gave it.',
          agrees: 'Agrees with B and E. Disagrees with A and C.'
        }
      },
      {
        title: 'John Adams\'s argument for the defense',
        creator: 'John Adams, lawyer for Preston and the soldiers',
        date: '1770',
        type: 'courtroom argument',
        note: 'At the soldiers\' trial Adams argued that they fired in self-defense against a threatening crowd. He told the jury, "Facts are stubborn things."',
        key: {
          purpose: 'To persuade the jury that the soldiers acted in self-defense and should not be found guilty of murder.',
          pov: 'Has the point of view of the soldiers\' defense lawyer, even though Adams himself was a Patriot.',
          reliability: 3,
          why: 'He was not an eyewitness and his job was to argue one side, but he built his case on testimony given under oath in court.',
          adds: 'The legal argument for self-defense. The outcome: in separate trials, Preston was acquitted, six soldiers were acquitted, and two soldiers were convicted of manslaughter.',
          agrees: 'Agrees with B and D. Disagrees with A and C.'
        }
      }
    ]
  };

  var LEXINGTON = {
    name: 'Lexington Green (example)',
    level: 'academic',
    prefill: 'sources',
    title: 'Who fired first on Lexington Green?',
    intro: 'At sunrise on April 19, 1775, British regulars marching from Boston to Concord met Captain John Parker\'s company of Lexington militia on the town green. Shots were fired. Eight militiamen were killed and others wounded; one British soldier was wounded. No one has ever proved which side fired the first shot. Use the five sources to decide what most likely happened.',
    rows: [
      {
        title: 'Captain John Parker\'s deposition',
        creator: 'Captain John Parker, commander of the Lexington militia',
        date: '1775',
        type: 'sworn statement',
        note: 'Sworn within a week of the battle, one of many statements the Massachusetts Provincial Congress collected and sent to Britain. Parker says his men agreed not to meddle with the regulars unless the regulars insulted or bothered them, that he ordered them to break up and not to fire, and that the troops rushed in and fired on them without any provocation, killing eight.',
        key: {
          purpose: 'To put on record, under oath, that the militia did not start the fight, so that people in Britain would blame the army.',
          pov: 'Has the point of view of the militia captain, whose men were killed and who would be blamed if they had fired first.',
          reliability: 2,
          why: 'He was there and spoke under oath within days, but the statements were gathered to make the colonies\' case, and he had a strong reason to show his men were not to blame.',
          adds: 'The militia commander\'s own claim that he ordered his men to break up and not to fire.',
          agrees: 'Agrees with D and E that the regulars fired first. Disagrees with B and C.'
        }
      },
      {
        title: 'Lieutenant John Barker\'s diary',
        creator: 'Lieutenant John Barker, a British officer of the King\'s Own (4th) Regiment',
        date: '1775',
        type: 'diary',
        note: 'Barker was with the British column sent to Concord. In his diary he writes that the militia fired one or two shots as the regulars came near, and that the soldiers then rushed forward without any orders, fired and scattered them. He complains that the men were so wild they could hear no orders. The diary was not published until about a hundred years later.',
        key: {
          purpose: 'To keep a private record of what he saw and thought; it was not written for the public.',
          pov: 'Has the point of view of a British officer in the column that was accused of firing first.',
          reliability: 3,
          why: 'He was there, and a private diary had no audience to persuade; he even admits the soldiers broke discipline. But in the smoke and noise he may not have seen who really fired first.',
          adds: 'A British officer admitting, in private, that the soldiers fired and charged without orders and could not be controlled.',
          agrees: 'Agrees with C that the militia fired first. Disagrees with A, D and E.'
        }
      },
      {
        title: 'Major John Pitcairn\'s report to General Gage',
        creator: 'Major John Pitcairn, the British officer leading the advance companies',
        date: '1775',
        type: 'official report',
        note: 'Written to his commander, General Thomas Gage, in the days after the battle. Pitcairn says he told his men not to fire but to surround and disarm the militia. Then some colonists who had jumped over a wall fired four or five shots and wounded a soldier, his own horse was hit from somewhere, and shots came from a meeting house. After that, he says, the light infantry began firing without orders.',
        key: {
          purpose: 'To explain to his commander how the fighting started and why it was not his fault.',
          pov: 'Has the point of view of the officer in charge on the green, who would answer for his men\'s actions.',
          reliability: 2,
          why: 'He was there and wrote soon after, but he was explaining himself to his commander and had reason to show that the colonists fired first.',
          adds: 'The commander\'s claim that he gave an order not to fire, and the detail that his own horse was hit.',
          agrees: 'Agrees with B that the militia fired first. Disagrees with A, D and E.'
        }
      },
      {
        title: '"The Battle of Lexington" engraving',
        creator: 'Amos Doolittle, from drawings by Ralph Earl',
        date: '1775',
        type: 'engraving',
        note: 'Doolittle, a Connecticut militiaman who arrived after the battle, and the artist Ralph Earl are said to have visited the scene and talked with people there. The print, sold in December 1775, shows the regulars in a line firing on the militia, who are scattering, with some men down.',
        key: {
          purpose: 'To show colonists what happened at the first battle of the war, from the colonial side, and to sell prints.',
          pov: 'Has a Patriot point of view: the militia are shown scattering, not fighting back.',
          reliability: 2,
          why: 'The artists are said to have seen the place and spoken with people who were there, so the layout may be close, but they did not see the shooting, and the picture tells one side\'s story.',
          adds: 'A picture of the green and of how the colonists described the scene within months.',
          agrees: 'Agrees with A and E that the regulars fired first. Disagrees with B and C.'
        }
      },
      {
        title: 'Veterans\' statements, fifty years later',
        creator: 'Surviving Lexington militiamen, collected by Elias Phinney for his history of the battle',
        date: '1825',
        type: 'sworn statements',
        note: 'Fifty years after the battle, surviving members of Parker\'s company gave new sworn statements for a book about Lexington. They still say the regulars fired first, but some now say that a few militiamen fired back. At the time, Lexington and Concord were arguing over which town had first stood up to the British.',
        key: {
          purpose: 'To record the veterans\' memories and show that Lexington\'s men did fight back.',
          pov: 'Has the point of view of old veterans, and of a town that wanted credit for the first resistance.',
          reliability: 2,
          why: 'They were there, but fifty years had passed, and the town now had a new reason to tell the story differently.',
          adds: 'It shows the story changing: in 1775 the colonists stressed that they did not fire; in 1825 they stressed that they fought back.',
          agrees: 'Agrees with A and D that the regulars fired first. Disagrees with B and C. Adds something A leaves out: some militia fired back.'
        }
      }
    ]
  };

  var TONKIN = {
    name: 'Gulf of Tonkin (example)',
    level: 'academic',
    prefill: 'sources',
    title: 'What happened in the Gulf of Tonkin in August 1964?',
    intro: 'In early August 1964 the United States government reported two attacks by North Vietnamese patrol boats on U.S. Navy destroyers in the Gulf of Tonkin, off the coast of North Vietnam: one on August 2 and a second on the night of August 4. Within days Congress passed a resolution that the President later used to send far more American forces to Vietnam. Use the five sources to decide what most likely happened on each date.',
    rows: [
      {
        title: 'President Johnson\'s address to the nation',
        creator: 'President Lyndon B. Johnson',
        date: 'August 4, 1964',
        type: 'televised address',
        note: 'Late on the night of August 4, Johnson told Americans that North Vietnamese boats had attacked U.S. ships on the high seas again that day. He said American aircraft were already striking the boats and the bases that supported them, that he would ask Congress for a resolution of support, and that the United States still sought no wider war.',
        key: {
          purpose: 'To tell the public about the attack, explain the air strikes he had ordered, and build support for a resolution in Congress.',
          pov: 'Has the point of view of the President, who had decided to strike back and wanted the country and Congress behind him.',
          reliability: 2,
          why: 'He spoke within hours of the reported attack, while the ships\' own reports were still uncertain, and he had reasons to act quickly and look firm.',
          adds: 'What the public was told that night, and the decision to strike back.',
          agrees: 'Agrees with B. Disagrees with D and E about August 4. C raises doubts about the attack he describes.'
        }
      },
      {
        title: 'The Gulf of Tonkin Resolution',
        creator: 'The United States Congress',
        date: 'August 1964',
        type: 'joint resolution of Congress',
        note: 'Passed on August 7, 1964, by 416 to 0 in the House and 88 to 2 in the Senate. It says North Vietnamese naval units had deliberately and repeatedly attacked U.S. ships in international waters, and it approves the President taking all necessary measures to repel attacks on U.S. forces and prevent further aggression.',
        key: {
          purpose: 'To give the President power to use military force in Southeast Asia without a declaration of war.',
          pov: 'Has the point of view of a Congress acting on what the administration told it, in a hurry, during a crisis.',
          reliability: 2,
          why: 'It is an exact record of what Congress decided, but not of what happened at sea: its account of the attacks came from the administration.',
          adds: 'The result: broad powers that later presidents used to widen the war.',
          agrees: 'Agrees with A. Disagrees with D and E about August 4.'
        }
      },
      {
        title: 'Navy messages from the destroyers',
        creator: 'Captain John J. Herrick, commander of the destroyer patrol, aboard the USS Maddox',
        date: 'August 4, 1964',
        type: 'cables',
        note: 'The ships first reported being attacked by torpedo boats at night in rough weather. Within hours Herrick sent a message saying that many of the reported contacts and torpedoes now seemed doubtful, that freak weather on the radar and overeager sonar operators may explain much, that no one on the Maddox had actually seen an enemy boat, and that a full review should be made before any further action. Later that day he reported that the details were confusing but that he believed the first ambush was real.',
        key: {
          purpose: 'To report to Navy commanders what the ships had detected, and how sure the commander was.',
          pov: 'Has the point of view of the officer on the scene, who was responsible for his ships and their reports.',
          reliability: 3,
          why: 'Written within hours by the commander on the spot, for his superiors, not the public; but it was night, the weather was bad, and he was unsure himself.',
          adds: 'The doubts of the people who were there, on the same day, before any decision was made.',
          agrees: 'Partly agrees with D and E: it raised the doubts about August 4 that they later back up. Its doubts undercut A and B, which treat the attack as certain.'
        }
      },
      {
        title: 'The National Security Agency\'s historical study',
        creator: 'Robert J. Hanyok, a historian at the National Security Agency',
        date: 'about 2001, released 2005',
        type: 'government history',
        note: 'An internal study, written around 2001 and released to the public in 2005, of the agency\'s own intercepted North Vietnamese radio messages. Hanyok found that the August 2 attack did happen, but concluded that no attack took place on August 4, and that the reports given to leaders in 1964 used only the intercepts that seemed to show an attack and left out most of the others.',
        key: {
          purpose: 'To study, inside the agency, how its intelligence about August 4 was handled and what the records really show.',
          pov: 'Has the point of view of a historian inside the same agency whose 1964 reports he was examining.',
          reliability: 4,
          why: 'It was written decades later by someone with the original intercepts in hand and no decision to defend; it is still one agency\'s review of its own records.',
          adds: 'The evidence behind the claim, and how leaders were given only part of it.',
          agrees: 'Agrees with E, and backs up the doubts in C. Disagrees with A and B about August 4.'
        }
      },
      {
        title: 'General Giap\'s answer to Robert McNamara',
        creator: 'General Vo Nguyen Giap, North Vietnam\'s defense minister in 1964',
        date: '1995',
        type: 'statement at a meeting',
        note: 'In 1995 Robert McNamara, who had been the U.S. Secretary of Defense in 1964, met Giap in Hanoi and asked what had happened. Giap told him that North Vietnamese boats did attack the Maddox on August 2, but that nothing happened on August 4.',
        key: {
          purpose: 'To answer a former enemy\'s question about the past, thirty years later.',
          pov: 'Has the point of view of a leader of North Vietnam, the other side in the war.',
          reliability: 2,
          why: 'He was a top leader in Hanoi at the time and would know of orders to attack, but he spoke thirty years later, and his government had its own reasons for how it told the story.',
          adds: 'The other side\'s account: it admits the first attack and denies the second.',
          agrees: 'Agrees with D, and backs up the doubts in C. Disagrees with A and B about August 4.'
        }
      }
    ]
  };

  var ALAMO = {
    name: 'The Alamo (example)',
    level: 'academic',
    prefill: 'sources',
    title: 'What happened at the Alamo, and why do the stories differ?',
    intro: 'In February 1836, during the Texas Revolution, a small force of Texan rebels held the Alamo, an old mission at San Antonio de Béxar, against the Mexican army of General Antonio López de Santa Anna. After a siege of thirteen days, Mexican troops stormed the Alamo before dawn on March 6, 1836. Nearly all the defenders were killed; some women and children inside, and Travis\'s enslaved servant Joe, survived. Use the four sources to decide what most likely happened.',
    rows: [
      {
        title: 'Travis\'s letter "To the People of Texas & All Americans in the World"',
        creator: 'Lieutenant Colonel William Barret Travis, commander of the Alamo\'s garrison',
        date: 'February 24, 1836',
        type: 'letter',
        note: 'Written on the second day of the siege and carried out by a rider. Travis says he is besieged by a thousand or more Mexicans under Santa Anna, that he has been under bombardment for a day without losing a man, that the enemy demanded surrender or death and he answered with a cannon shot, and that he will never surrender or retreat. He asks for help and signs off "Victory or Death."',
        key: {
          purpose: 'To bring reinforcements and supplies quickly; it was copied and printed in Texas newspapers.',
          pov: 'Has the point of view of the rebel commander, who badly needed help.',
          reliability: 3,
          why: 'He was there and wrote as it happened, but he wrote to stir people to come, so he had reason to make the danger and his men\'s courage stand out.',
          adds: 'What the defenders knew and intended near the start of the siege, before anyone knew how it would end.',
          agrees: 'Agrees with D that the defenders meant to fight rather than give up. It was written before the end, so it cannot speak to the assault that B and C describe.'
        }
      },
      {
        title: 'Santa Anna\'s report of the assault',
        creator: 'General Antonio López de Santa Anna, commander of the Mexican army',
        date: 'March 6, 1836',
        type: 'official report',
        note: 'Sent to Mexico\'s minister of war on the day of the battle. Santa Anna reports a complete victory: the fortress taken by storm, its defenders all killed. He counts about 600 enemy dead and gives much smaller numbers for his own dead.',
        key: {
          purpose: 'To report a victory to his government and show that the campaign against the rebels was going well.',
          pov: 'Has the point of view of the Mexican commander, who ordered the assault and would be judged on its cost.',
          reliability: 2,
          why: 'He commanded the attack, but his count of enemy dead is far above what historians accept today (roughly 180 to 250 defenders), and he had reason to make the victory look large and his losses small.',
          adds: 'The Mexican government\'s side: the defenders as rebels against Mexico, and the assault as the commander described it.',
          agrees: 'Agrees with C that the Alamo fell in an assault and the defenders were killed. Disagrees with D, which shows them as heroes, not rebels.'
        }
      },
      {
        title: 'Susanna Dickinson\'s later statements',
        creator: 'Susanna Dickinson, a survivor whose husband, an artillery officer, died in the battle',
        date: '1836 to the 1880s',
        type: 'statements and interviews',
        note: 'Dickinson was inside the church with her baby daughter during the assault. After the battle Santa Anna let her go, and she carried news of the fall to the Texan army. Over the rest of her life she gave several statements and interviews, written down by others, and they differ from one another in details such as numbers and how some defenders died.',
        key: {
          purpose: 'To tell what she saw, often in answer to questions from officials, writers and reporters.',
          pov: 'Has the point of view of a survivor from inside the Alamo who lost her husband there.',
          reliability: 2,
          why: 'She was there, but she saw little of the fighting from inside the church, she spoke years later, others wrote down her words, and her accounts do not always agree.',
          adds: 'An inside view of the end from someone who was neither a fighter nor a commander.',
          agrees: 'Agrees with B that the Alamo fell in an assault and the defenders were killed. Her own statements do not always agree with each other.'
        }
      },
      {
        title: '"The Fall of the Alamo" painting',
        creator: 'Robert Jenkins Onderdonk, a Texas painter',
        date: '1903',
        type: 'painting',
        note: 'Painted almost seventy years after the battle. It shows David Crockett at the center of the fight, swinging his rifle like a club as Mexican soldiers close in: a heroic last stand.',
        key: {
          purpose: 'To honor the defenders and show the battle as a heroic last stand.',
          pov: 'Has the point of view of Texans in the early 1900s, remembering the Alamo as a story of heroes.',
          reliability: 1,
          why: 'Made long after, by someone who was not there, to honor the defenders. How Crockett died is still debated: some Mexican accounts say he was captured and executed after the fighting.',
          adds: 'How Texans came to remember the battle, which shapes how many people picture it today.',
          agrees: 'Agrees with A that the defenders would not give up. Disagrees with B, which treats the defenders as rebels.'
        }
      }
    ]
  };

  /* The menu, in order; Boston first, since doc() with no key is Boston. */
  var EXAMPLES = [
    { key: 'boston', label: 'Boston Massacre, 1770', doc: BOSTON },
    { key: 'lexington', label: 'Lexington Green, 1775', doc: LEXINGTON },
    { key: 'tonkin', label: 'Gulf of Tonkin, 1964', doc: TONKIN },
    { key: 'alamo', label: 'The Alamo, 1836', doc: ALAMO }
  ];

  root.ScmExample = {
    list: function () { return EXAMPLES.map(function (e) { return { key: e.key, label: e.label }; }); },
    doc: function (key) {
      var k = key === undefined ? 'boston' : key;
      for (var i = 0; i < EXAMPLES.length; i++) {
        if (EXAMPLES[i].key === k) return JSON.parse(JSON.stringify(EXAMPLES[i].doc));
      }
      return null;
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
