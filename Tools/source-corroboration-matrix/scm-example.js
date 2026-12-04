/* scm-example.js — ScmExample, the built-in example of 093 Source
   Corroboration Matrix (H22): five sources on the Boston Massacre, each with a
   teacher key of sample judgments.

   Sources A and B are the pair 028's corroboration example uses (Revere's
   engraving and the soldiers' side, here labeled a composite of their
   statements and defense testimony, since the accused could not testify); C, D and E add the
   town's pamphlet, Captain Preston's own account and John Adams's defense, so
   the grid has something to corroborate across. Every description and
   judgment is original wording, paraphrased for classroom use; the one short
   quotation ("Facts are stubborn things") is John Adams's, 1770, public
   domain. The facts were checked by a second model before shipping, and its
   corrections applied (AI-116, HISTORY.md).

   The key is sample judgments, not answers: a student who argues a
   different reliability from evidence is right to. It says a source "has a
   point of view"; it never calls one biased as a verdict.

     ScmExample.doc()   a fresh copy of the example document (level Academic,
                        pre-fill the sources). */
(function (root) {
  'use strict';

  var EXAMPLE = {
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

  root.ScmExample = {
    doc: function () { return JSON.parse(JSON.stringify(EXAMPLE)); }
  };
})(typeof window !== 'undefined' ? window : globalThis);
