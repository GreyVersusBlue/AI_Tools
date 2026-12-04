/* nsc-role-packs.js — skill-based discussion roles for 027 Novel Study / Reading Circles Manager (improvement E07).
   A plain script that publishes one global, `NscRolePacks`, so the page can read it and a pure-Node suite can import it.

   `skill` is six roles a teacher can add to a project from the Discussion Roles card ("Add skill roles"). Each has
   four prompts (open questions a student can answer from any novel, with no plot assumed) and four discussion stems
   (the first words of a sentence said aloud in the circle; a blank is written `...`). An added role is copied into
   the project as `{ name, prompts, stems }` with the lists joined by newlines, the same shape the role editor stores,
   so the teacher can change any of it afterwards; nothing here is read again once a role is added.

   Nothing here touches the page or storage. The six classic roles (Discussion Director and the rest) stay in the
   page's DEFAULT_ROLE_PROMPTS; a pack role is never named like one of them (nsc-role-packs.test.mjs holds that).
   Original wording, reading level grades 6 to 8, no book named. */
(function (global) {
  'use strict';

  var skill = [
    {
      name: 'Theme Tracker',
      prompts: [
        'What big idea about life does this section seem to be about?',
        'Which details in this section point to that idea?',
        'If you noticed a theme earlier, how does this section add to or change it?',
        'Is there a line that states the theme almost directly? Mark the page.'
      ],
      stems: [
        'The theme I see is ... because ...',
        'This idea shows up when ...',
        'Earlier I thought the theme was ..., but now I think ...',
        'A detail that supports this is ...'
      ]
    },
    {
      name: 'Character Change Tracker',
      prompts: [
        'Does any character seem different at the end of this section than at the start, and if so, who?',
        'If a character changed, what event, choice, or person seems to have caused it?',
        'If a character changed, what do they say or do now that they would not have said or done before?',
        'Which character has stayed the same so far, and why might the author keep them that way?'
      ],
      stems: [
        'At the start, ... was ..., but now ...',
        'The moment that changed ... was when ...',
        'You can tell ... has changed because ...',
        'I think ... has not changed yet because ...'
      ]
    },
    {
      name: 'Author\'s Craft Spotter',
      prompts: [
        'Does the pace of this section slow down or speed up anywhere, and what did the author do to cause that?',
        'Whose point of view is this section told from, and how would it change if someone else told it?',
        'How does the way this section begins or ends make you want to keep reading?',
        'Which choice the author made in this section stood out most to you, such as a very short sentence, a cliffhanger, or a jump in time?'
      ],
      stems: [
        'The author chose to ... so that readers ...',
        'I noticed the author ... on page ..., and it made me feel ...',
        'If this part were told by ..., it would ...',
        'The way this section ends makes me ...'
      ]
    },
    {
      name: 'Figurative Language Finder',
      prompts: [
        'Look for a simile or metaphor in this section. If you find one, what two things are being compared?',
        'If you found a comparison, what feeling or picture does it create that plain words would not?',
        'If the author uses personification, exaggeration, or a sound word, where is it and what does it add?',
        'Is there a phrase in this section that does not mean exactly what its words say? Mark the page.'
      ],
      stems: [
        'On page ..., the author compares ... to ...',
        'This comparison makes me picture ...',
        'The author could have just said ..., but instead ...',
        'I think this phrase really means ...'
      ]
    },
    {
      name: 'Questioner',
      prompts: [
        'What are two questions about this section that have no single right answer?',
        'Is there a choice a character made that you want to ask about, and what is your question?',
        'Is there anything the author left unexplained, and what would you ask about it?',
        'Which of your questions should the group talk about first, and why?'
      ],
      stems: [
        'I wonder why ...',
        'What would have happened if ...?',
        'Why do you think the author ...?',
        'I am confused about ..., so does anyone know ...?'
      ]
    },
    {
      name: 'Predictor',
      prompts: [
        'What do you think will happen next? Give two clues from the text.',
        'What do you think a character will do next, and why?',
        'Which detail in this section might turn out to matter later?',
        'How do you think the story will end, and what makes you think so?'
      ],
      stems: [
        'I predict that ... because the text says ...',
        'Based on ..., I think what happens next is ...',
        'I think ... is a clue that ...',
        'I am not sure, but I expect ...'
      ]
    }
  ];

  /** A pack role as the record the page stores: copies, lists joined by newlines. */
  function toRole(r) {
    return { name: r.name, prompts: r.prompts.join('\n'), stems: r.stems.join('\n') };
  }

  /** The pack role called `name`, or null. */
  function find(name) {
    for (var i = 0; i < skill.length; i++) if (skill[i].name === name) return skill[i];
    return null;
  }

  global.NscRolePacks = { skill: skill, toRole: toRole, find: find };
})(typeof globalThis !== 'undefined' ? globalThis : this);
