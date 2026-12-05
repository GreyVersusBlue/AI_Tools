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
     checked is recorded in HISTORY.md (AI-179).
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
    }
  ];

  global.DbqExamples = { packets: packets };
})(typeof window !== 'undefined' ? window : globalThis);
