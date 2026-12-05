/* dbq-examples.js — the example packets 056 offers beside Child Labor.

   Plain data, no DOM: `DbqExamples.packets` is a list of
   { key, label, title, context, essayPrompt, sources: [{ title, text, citation, question }] },
   and 056 turns an entry into a packet (ids, rubric, shared questions) with
   its own helpers. Child Labor stays inside the page, unchanged, as the
   first-run packet.

   Two kinds of source, and the citation always says which (H07):
   - a short TRUE EXCERPT of a public-domain text. The words are the
     document's own, spelling and capitals as printed; an omission is marked
     with an ellipsis (...) and nothing else is changed. Where each was
     checked is recorded in HISTORY.md (AI-179, AI-182).
   - an ORIGINAL COMPOSITE, whose citation says "written for this packet".
     It is never given a real person's name.
   Do not "tidy" an excerpt's old spelling or punctuation: it is a quotation.

   Each source is 60 to 140 words by CedgReadability's count, which
   Tools/dbq-source-packet-builder/test/example-packets.test.mjs holds. */
(function (global) {
  'use strict';

  var packets = [
    {
      key: 'revolution',
      label: 'Causes of the American Revolution',
      title: 'Causes of the American Revolution',
      context: 'In 1763 Britain and its American colonists celebrated victory over France in the French and Indian War. The war had left Britain deep in debt, and Parliament began taxing the colonies to help pay for their defence: first the Sugar Act of 1764, then the Stamp Act of 1765, a tax on newspapers, legal papers and other printed documents. Colonists protested, and Parliament repealed the Stamp Act but insisted on its authority. Over the next ten years the quarrel grew, until the Declaration of Independence in 1776. Use the sources below to trace how the argument changed.',
      essayPrompt: 'Using the sources and what you know, explain why colonists who had cheered the 1763 victory over France came to reject Parliament’s authority by 1776.',
      sources: [
        {
          title: 'The Stamp Act Congress Resolves',
          text: 'That it is inseparably essential to the freedom of a people, and the undoubted right of Englishmen, that no taxes be imposed on them, but with their own consent, given personally, or by their representatives.\n' +
            'That the people of these colonies are not, and from their local circumstances cannot be, represented in the House of Commons in Great-Britain.\n' +
            'That the only representatives of the people of these colonies, are persons chosen therein by themselves, and that no taxes ever have been, or can be constitutionally imposed on them, but by their respective legislatures.',
          citation: 'Resolutions of the Stamp Act Congress, New York, October 19, 1765: the third, fourth and fifth resolutions, verbatim.',
          question: 'According to the resolutions, who alone may tax the colonists, and why?'
        },
        {
          title: 'Parliament Answers: The Declaratory Act',
          text: 'Whereas several of the houses of representatives in his Majesty\'s colonies and plantations in America, have of late against law, claimed to themselves ... the sole and exclusive right of imposing duties and taxes upon his majesty\'s subjects in the said colonies and plantations; ... That the said colonies and plantations in America have been, are, and of right ought to be, subordinate unto, and dependent upon the imperial crown and parliament of Great Britain; and that the King\'s majesty, by and with the advice and consent of the lords spiritual and temporal, and commons of Great Britain, in parliament assembled, ... of right ought to have, full power and authority to make laws and statutes of sufficient force and validity to bind the colonies and people of America, subjects of the crown of Great Britain, in all cases whatsoever ...',
          citation: 'The Declaratory Act, passed by Parliament, March 1766: excerpt, verbatim with omissions marked (...).',
          question: 'What power does Parliament claim over the colonies, and which colonial claim is it answering?'
        },
        {
          title: 'A Loyalist Merchant’s Letter',
          text: 'I have no love for the duty on tea, and I signed no address praising it. But I cannot follow my neighbours who would answer a tax of threepence with the ruin of all our trade. My ships sail under the protection of the British navy. My credit comes from merchants in London, and my customers in the West Indies buy from me because we are all subjects of one king. If we break with Parliament, who will guard our coasts and our cargoes? Let us petition, and petition again, as loyal subjects. A quarrel within a family can be mended. A war with the greatest power on earth cannot be taken back.',
          citation: 'A loyalist merchant’s letter, 1774. Written for this packet: a composite of arguments loyalists made, not a real document.',
          question: 'Why does the merchant want to stay within the empire, even though he dislikes the tax?'
        },
        {
          title: 'The Declaration of Independence: Grievances',
          text: 'He has kept among us, in times of peace, Standing Armies without the Consent of our legislatures. ...\n' +
            'He has combined with others to subject us to a jurisdiction foreign to our constitution, and unacknowledged by our laws; giving his Assent to their Acts of pretended Legislation:\n' +
            'For Quartering large bodies of armed troops among us: ...\n' +
            'For cutting off our Trade with all parts of the world:\n' +
            'For imposing Taxes on us without our Consent:\n' +
            'For depriving us in many cases, of the benefits of Trial by Jury: ...\n' +
            'For suspending our own Legislatures, and declaring themselves invested with power to legislate for us in all cases whatsoever.',
          citation: 'The Declaration of Independence, July 4, 1776: grievances, verbatim with omissions marked (...).',
          question: 'Which grievance repeats the Declaratory Act\u2019s own words, and what does that show about how the argument changed?'
        }
      ]
    },
    {
      key: 'westward',
      label: 'Westward Expansion',
      title: 'Westward Expansion',
      context: 'Between 1830 and 1877 American settlement spread from the Mississippi valley to the Pacific. Many white Americans saw that growth as a right and a promise. For the Native nations who already lived on the land, it meant removal, war and the loss of their homes. Use the sources below to decide who gained from westward expansion, who lost, and how each source shows it.',
      essayPrompt: 'Using the sources and what you know, explain who gained and who lost as the United States expanded west between 1830 and 1877. For each source, say whose gain or loss it shows, and how.',
      sources: [
        {
          title: 'The Indian Removal Act',
          text: 'That it shall and may be lawful for the President of the United States to cause so much of any territory belonging to the United States, west of the river Mississippi, ... to be divided into a suitable number of districts, for the reception of such tribes or nations of Indians as may choose to exchange the lands where they now reside, and remove there; ...\n' +
            '... it shall and may be lawful for the President solemnly to assure the tribe or nation with which the exchange is made, that the United States will forever secure ... to them, and their heirs or successors, the country so exchanged with them; ... Provided always, That such lands shall revert to the United States, if the Indians become extinct, or abandon the same.',
          citation: 'The Indian Removal Act, May 28, 1830: from Sections 1 and 3, verbatim with omissions marked (...).',
          question: 'What does the law offer the tribes, and what condition is attached to the promise of land "forever"?'
        },
        {
          title: 'Manifest Destiny',
          text: 'Texas is now ours. ... She comes within the dear and sacred designation of Our Country; ... Why, were other reasoning wanting, in favor of now elevating this question of the reception of Texas into the Union ... up to its proper level of a high and broad nationality, it surely is to be found, found abundantly, in the manner in which other nations have undertaken to intrude themselves into it, between us and the proper parties to the case, in a spirit of hostile interference against us, for the avowed object of thwarting our policy and hampering our power, limiting our greatness and checking the fulfillment of our manifest destiny to overspread the continent allotted by Providence for the free development of our yearly multiplying millions.',
          citation: 'John L. O’Sullivan, “Annexation,” United States Magazine and Democratic Review, July–August 1845: excerpt, verbatim with omissions marked (...).',
          question: 'What does O’Sullivan mean by “manifest destiny,” and who does he say gave the continent to the United States?'
        },
        {
          title: 'The Homestead Act',
          text: 'That any person who is the head of a family, or who has arrived at the age of twenty-one years, and is a citizen of the United States, or who shall have filed his declaration of intention to become such, as required by the naturalization laws of the United States, and who has never borne arms against the United States Government or given aid and comfort to its enemies, shall, from and after the first January, eighteen hundred and sixty-three, be entitled to enter one quarter section or a less quantity of unappropriated public lands ...\n' +
            '... Provided, however, That no certificate shall be given or patent issued therefor until the expiration of five years from the date of such entry ...',
          citation: 'The Homestead Act, May 20, 1862: from Sections 1 and 2, verbatim with omissions marked (...).',
          question: 'Who could claim land under this act, and how long did a settler have to wait for the title?'
        },
        {
          title: 'Chief Joseph Surrenders',
          text: 'I am tired of fighting. Our chiefs are killed. Looking Glass is dead. Too-hul-hul-sote is dead. The old men are all dead. It is the young men who say yes or no. He who led on the young men is dead. It is cold and we have no blankets. The little children are freezing to death. My people, some of them, have run away to the hills, and have no blankets, no food; no one knows where they are—perhaps freezing to death. I want to have time to look for my children and see how many of them I can find. Maybe I shall find them among the dead. Hear me, my chiefs. I am tired; my heart is sick and sad. From where the sun now stands I will fight no more forever.',
          citation: 'Chief Joseph of the Nez Perce, surrender words at the Bear Paw Mountains, Montana Territory, October 5, 1877, spoken through an interpreter and recorded by Lt. C. E. S. Wood: verbatim.',
          question: 'What has the war cost Chief Joseph’s people, according to his words?'
        }
      ]
    },
    {
      key: 'romanRepublic',
      label: 'Fall of the Roman Republic',
      title: 'Fall of the Roman Republic',
      context: 'In 133 BCE Rome ruled lands all around the Mediterranean, but it was still governed as a republic: two consuls elected each year, a Senate of former officials, assemblies of citizens, and tribunes of the people who could veto. Wealthy families had gathered huge estates worked by enslaved people, while many small farmers who served in the army lost their land. When the tribune Tiberius Gracchus proposed giving public land to poor citizens, senators and their supporters killed him in a riot. Over the next century, generals with loyal armies fought one another for power. In 49 BCE Julius Caesar led his army across the Rubicon into Italy, and in 27 BCE his heir Octavian took the name Augustus and became Rome’s sole ruler in practice, though he kept the Republic’s offices and forms. Use the sources below to explain how that happened.',
      essayPrompt: 'Using the sources and what you know, explain why the Roman Republic turned to one-man rule in the century between 133 BCE and 27 BCE.',
      sources: [
        {
          title: 'Tiberius Gracchus Speaks for the Poor',
          text: '"The savage beasts," said he, "in Italy, have their particular dens, they have their places of repose and refuge; but the men who bear arms, and expose their lives for the safety of their country, enjoy in the meantime nothing more in it but the air and light; and having no houses or settlements of their own, are constrained to wander from place to place with their wives and children." ... They fought indeed, and were slain, but it was to maintain the luxury and the wealth of other men. They were styled the masters of the world, but in the meantime had not one foot of ground which they could call their own.',
          citation: 'Plutarch, Life of Tiberius Gracchus, written about 100 CE, reporting a speech of 133 BCE; the translation known as Dryden’s, revised by Arthur Hugh Clough, 1859: excerpt, verbatim with omissions marked (...).',
          question: 'According to Tiberius Gracchus, as Plutarch reports him, what is unfair about the way Rome treats its soldiers?'
        },
        {
          title: 'A Senator Defends the Old Order',
          text: 'Our ancestors gave this city its laws, and they gave the Senate the care of them. For nearly four hundred years the Senate has guided Rome through its wars, against Carthage and against the kings of the East, and Rome has never been greater. Now a tribune would take public land that good families have farmed and improved for generations, and hand it out by a vote of the crowd. When another tribune used his lawful veto, the same crowd voted him out of office. If one man may do that, what law is safe? Today it is land. Tomorrow it will be the treasury, and then the armies. If reform is needed, let it come through the Senate, as it always has.',
          citation: 'A senator’s speech, 133 BCE. Written for this packet: a composite of arguments Roman senators made against land reform, not a real document.',
          question: 'Why does the senator say the land reform is dangerous, and who does he think should decide on reform?'
        },
        {
          title: 'A Veteran’s Complaint',
          text: 'I joined the legions with nothing but my name, because the general would take men who owned no land. For six years I marched where he sent me, to Africa against King Jugurtha and north against the Cimbri. We were told there would be land for us when we were discharged. That was two years ago, and I still have no farm. The Senate argues about whether veterans should have land at all, and the men who sit there already own estates worked by slaves. My general has kept faith with us more often than Rome has. If he ever calls on his old soldiers again, he will not have to call twice.',
          citation: 'A discharged soldier’s complaint, about 100 BCE. Written for this packet: a composite of the situation of veterans after the army reforms of 107 BCE, not a real document.',
          question: 'Why is the veteran more loyal to his general than to the Senate?'
        },
        {
          title: 'Caesar Crosses the Rubicon',
          text: 'Then, overtaking his cohorts at the river Rubicon, which was the boundary of his province, he paused for a while, and realising what a step he was taking, he turned to those about him and said: "Even yet we may draw back; but once cross yon little bridge, and the whole issue is with the sword." As he stood in doubt, this sign was given him. ... Then Caesar cried: "Take we the course which the signs of the gods and the false dealing of our foes point out. The die is cast," said he.',
          citation: 'Suetonius, The Life of Julius Caesar, sections 31 and 32, written about 121 CE, describing January 49 BCE; translated by J. C. Rolfe, Loeb Classical Library, 1913: excerpt, verbatim with omissions marked (...).',
          question: 'Why does Caesar hesitate at the Rubicon, and what does he mean when he finally says “the die is cast”?'
        }
      ]
    },
    {
      key: 'silkRoad',
      label: 'The Silk Road',
      title: 'The Silk Road',
      context: 'The Silk Road was not one road but a web of routes across Asia, linking China with Central Asia, India, Persia and the Mediterranean. Around 138 BCE the Han emperor Wu sent the envoy Zhang Qian west to look for allies, and his reports turned China’s attention to the lands beyond its borders. For more than a thousand years afterward, caravans carried silk, paper, spices, glass, horses and much else, usually passing goods from trader to trader rather than travelling the whole way. Ideas travelled too: Buddhism spread from India into China along these routes. All four sources were written for this packet from what historians know. Use them to see what moved along the road, and what it cost.',
      essayPrompt: 'Using the sources and what you know, explain how the Silk Road spread goods and ideas across Asia, and who paid the costs.',
      sources: [
        {
          title: 'A Han Court Record',
          text: 'In this year the envoy Zhang Qian returned to Chang\'an after thirteen years away. He had been sent west to seek the Yuezhi as allies against the Xiongnu, but the Xiongnu captured him and held him for more than ten years. He escaped and reached the kingdoms of the west, and on his way home he was captured again. Of the more than one hundred men who set out with him, only two returned. He reports that the horses of Dayuan are of great strength, and that in Daxia he saw cloth and bamboo canes from our own southwest, brought there by traders through India. The emperor has ordered that more envoys be sent.',
          citation: 'A Han court record, about 126 BCE. Written for this packet: a composite based on the Han histories’ account of Zhang Qian’s mission, not a real document.',
          question: 'What did Zhang Qian’s journey cost, and what did China learn from it?'
        },
        {
          title: 'A Monk’s Letter',
          text: 'To my teacher at the monastery in Kucha: we reached Dunhuang after two months on the road. I carry the sutras wrapped in oiled cloth, and I guard them more closely than the merchants guard their silk. One of our brothers fell sick in the desert, and we buried him beside the road. At every oasis there are people who have heard of the Buddha\'s teaching but cannot read it in their own language, so I spend the evenings explaining what I can. In Chang\'an, I am told, the ruler wishes the scriptures put into Chinese. If I live to reach it, that will be my work.',
          citation: 'A Buddhist monk’s letter, about 400 CE. Written for this packet: a composite of what monks travelling east to China wrote and faced, not a real document.',
          question: 'How did the monk help Buddhism spread, and what did the journey cost him and his companions?'
        },
        {
          title: 'A Caravan Guide’s Advice',
          text: 'You want to go on to Kashgar? Then listen. The Taklamakan Desert fills the middle of the Tarim Basin, and caravans avoid crossing it. We go around it, along the oasis towns at the foot of the mountains, from well to well. Load your camels lightly and carry water for four days, because a sandstorm can bury a well or hide the road. If you hear voices calling in the desert at night, do not follow them. Travel with others, because bandits watch the passes. And pay the officials at every town without complaint. Each will take his share of your goods, but without his pass you go no further.',
          citation: 'A caravan guide at Dunhuang, about 650 CE. Written for this packet: a composite of the dangers and costs travellers described, not a real document.',
          question: 'What dangers and costs does the guide warn about, and how did travellers try to avoid them?'
        },
        {
          title: 'A Merchant’s Ledger',
          text: 'Bought in Chang\'an: 40 bolts of silk; 300 sheets of paper. Paid in silver coins and in 6 bolts of silk.\n' +
            'Paid at Turfan: a share of the goods to the officials, and a new pass.\n' +
            'Lost in the desert: one camel, with its load of paper.\n' +
            'Sold in Samarkand: 20 bolts of silk, at twice what they cost.\n' +
            'Bought from a Persian trader: 12 glass cups, packed in straw. Two broke on the road.\n' +
            'Bought from a trader from India: pepper, 2 sacks.\n' +
            'Note for my son: do not sell all the silk here. It fetches more in Persia, and the glass and pepper fetch more in Chang\'an.',
          citation: 'A Sogdian merchant’s ledger, Samarkand, about 720 CE. Written for this packet: a composite of the goods Sogdian traders carried, not a real document.',
          question: 'Which goods moved west and which moved east, and why did the merchant carry them so far?'
        }
      ]
    }
  ];

  global.DbqExamples = { packets: packets };
})(typeof window !== 'undefined' ? window : globalThis);
