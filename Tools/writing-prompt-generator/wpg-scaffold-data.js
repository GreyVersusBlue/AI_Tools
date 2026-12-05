/* Writing Prompt Generator — sentence starters and "if you're stuck" lines.

   This file is only words, so a teacher (or whoever keeps this site) can change
   a line without touching any code. NO TEACHER HAS REVIEWED THESE LINES. They
   were written in one sitting by an AI model, then on 2026-12-03 a second model
   read all 168 against the rules below and the questions in HISTORY.md (would a
   student of that band understand it, does it fit every prompt its list can be
   paired with, does it stay off emotion words and personal disclosure, is a
   stuck line one step) and 23 were replaced; the table of verdicts is in
   HISTORY.md. That is not a teacher's reading: read them before a class does.
   The 88 lines for the four genres E05 added (response, analysis, poetry,
   cer; 6 starters and 5 stuck lines per genre per band) were written the same
   way on 2026-12-05 and read by a second model against these rules; HISTORY.md
   has what it changed. No teacher has read those either.

   How a line is found: wpg-scaffolds.js looks at the prompt's grade band
   ('ms' or 'hs'), its genre, and a task read off the prompt's own words
   (the 'tasks' below), then takes a few lines from that list, the same few
   every time for the same prompt.

   Rules a line has to keep (npm run test:writing-prompt-scaffolds checks them):
   - a starter ends with "..." so a student can see where to carry on, and holds
     no full sentence before that
   - a starter must make sense at the front of ANY prompt that list can be
     paired with. So a persuasive starter never takes a side ("I disagree"),
     a descriptive one never names an emotion (some prompts forbid it), and a
     narrative one never says what happened
   - an "if you're stuck" line is one concrete next step: a question to ask or a
     detail to picture. It is never a second prompt
   - keep every list at four lines or more: a sheet shows two to four */
(function (global) {
  'use strict';

  var STARTERS = {
    ms: {
      narrative: {
        any: [
          'It all started when...',
          'I still remember the moment...',
          'At first, I thought...',
          'The first thing I noticed was...',
          'Looking back now, I...',
          'The place I picture first is...',
          'I will never forget how...',
          'One detail I can still picture is...'
        ]
      },
      persuasive: {
        position: [
          'I think this because...',
          'My main reason is...',
          'Some people believe the opposite, but...',
          'One fact that supports my side is...',
          'The strongest example I can give is...',
          'Someone on the other side might say...',
          'The most important thing to think about is...',
          'This matters because...'
        ],
        audience: [
          'The first thing I want you to think about is...',
          'You might be wondering why...',
          'Imagine what it would be like if...',
          'One question you may have is...',
          'My strongest reason is...',
          'One thing you may not know is...',
          'Let me tell you why...'
        ]
      },
      descriptive: {
        any: [
          'The first thing I notice is...',
          'It looks, sounds, and feels like...',
          'What stands out most is...',
          'If I close my eyes, I can...',
          'Compared to everything around it, it is...',
          'To someone who was not there, I would say...',
          'A small detail most people miss is...',
          'It reminds me of...'
        ]
      },
      expository: {
        any: [
          'One important thing to know is...',
          'To understand this, it helps to know...',
          'A good example of this is...',
          'This matters because...',
          'The main idea is...',
          'One detail that explains it is...',
          'People often miss that...',
          'The simplest way to say it is...'
        ],
        steps: [
          'The first step is...',
          'Start by...',
          'Before getting into the steps, it helps to know...',
          'The most important tip is...',
          'A common mistake to avoid is...',
          'To get started, think about...',
          'The key to doing this well is...'
        ]
      },
      creative: {
        any: [
          'Nobody noticed at first, but...',
          'The strangest part was...',
          'Everything changed when...',
          'It was the kind of day when...',
          'Without warning, there was...',
          'The first sign that something was different was...',
          'Then, out of nowhere...',
          'Just when things seemed normal...'
        ],
        opening: [
          'Before anyone could say another word...',
          'Nobody expected that...',
          'Everything went quiet when...',
          'To understand how it got this far, you have to know...',
          'The next thing that happened was...',
          'It had all started earlier that day, when...'
        ]
      },
      response: {
        any: [
          'One part that stood out to me was...',
          'When I read the part where...',
          'The author made me wonder...',
          'One part reminds me of...',
          'One sentence I keep thinking about is...',
          'In the text, the author...'
        ]
      },
      analysis: {
        any: [
          'In the text, the author shows...',
          'One detail that reveals the most is...',
          'At the beginning of the text...',
          'By the end of the text...',
          'One detail that matters is...',
          'The author uses one detail to show...'
        ]
      },
      poetry: {
        any: [
          'If you look closely...',
          'Nobody notices the way...',
          'It is not just a...',
          'Listen to the sound of...',
          'Every time I pass by, I...',
          'What I remember most is...'
        ]
      },
      cer: {
        any: [
          'My claim is that...',
          'One piece of evidence is...',
          'The text says...',
          'My evidence proves my claim because...',
          'A piece of evidence I could add is...',
          'That evidence shows that...'
        ]
      }
    },
    hs: {
      narrative: {
        any: [
          'Looking back, the moment that mattered most was...',
          'I did not know it yet, but...',
          'What I remember most clearly is...',
          'It began with something small, like...',
          'At the time, I believed...',
          'One detail that still stands out is...',
          'Before that day, I had always...',
          'What I understand now is...'
        ]
      },
      persuasive: {
        position: [
          'The central issue is...',
          'The strongest evidence for my position is...',
          'Critics of my position would say...',
          'A real-world example of this is...',
          'This matters in everyday life because...',
          'The most important thing to weigh is...',
          'My position rests on...',
          'What this debate often overlooks is...',
          'If we look at the long-term effects...'
        ],
        audience: [
          'The first thing I ask you to consider is...',
          'You may be skeptical because...',
          'Consider what is at stake if...',
          'I understand the concern that...',
          'The strongest reason to act is...',
          'The people most affected by this are...'
        ]
      },
      descriptive: {
        any: [
          'What strikes me first is...',
          'The detail I keep returning to is...',
          'If I had to pick one image, it would be...',
          'Underneath the obvious details...',
          'A sound, smell, or texture that stays with me is...',
          'Up close, it is...',
          'If I stay with it long enough, I notice...'
        ]
      },
      expository: {
        any: [
          'To understand this, it helps to start with...',
          'The central idea is...',
          'One key factor is...',
          'A clear example of this is...',
          'What makes this important is...',
          'This is often misunderstood because...',
          'At its core, this is about...',
          'One way to look at it is...'
        ],
        steps: [
          'The first step is...',
          'Before starting, it helps to know...',
          'The most important thing to get right is...',
          'The step where things most often go wrong is...',
          'To begin with...',
          'The process starts with...'
        ]
      },
      creative: {
        any: [
          'By the time anyone noticed...',
          'The first sign that something was different was...',
          'It would have been easy to miss...',
          'What no one knew was...',
          'In the quiet before everything changed...',
          'Nothing at first suggested...',
          'The truth only came out when...',
          'Had anyone been watching...'
        ],
        opening: [
          'To understand how it got this far...',
          'Before anyone could speak again...',
          'What had led here was...',
          'The silence that followed...',
          'No one in the room knew that...',
          'Everything about this moment pointed to...'
        ]
      },
      response: {
        any: [
          'The passage I want to focus on is...',
          'What I notice about the text is...',
          'As I read, I began to see...',
          'One line that stays with me is...',
          'This text connects to...',
          'At first the text seems to say...'
        ]
      },
      analysis: {
        any: [
          'One way the author builds meaning is...',
          'One choice the author makes is...',
          'One pattern in the text is...',
          'Through one detail, the author...',
          'A closer look at the language shows...',
          'The structure of the text...'
        ]
      },
      poetry: {
        any: [
          'Somewhere between...',
          'No one tells you that...',
          'What stays with me is...',
          'Even now, the...',
          'This is the hour when...',
          'At the edge of...'
        ]
      },
      cer: {
        any: [
          'I claim that...',
          'The strongest evidence for this is...',
          'According to the text...',
          'My strongest evidence supports my claim because...',
          'A reader might object that...',
          'The evidence points to...'
        ]
      }
    }
  };

  var STUCK = {
    ms: {
      narrative: [
        'Picture the exact moment, then write down what you could see and hear.',
        'Ask yourself: what happened right before it, and who was there?',
        'Begin with the first thing someone said or thought, in quotation marks.',
        'Pick the one part you remember best and write only that part first.',
        'Ask yourself: what did I do or say, and what happened because of it?'
      ],
      persuasive: [
        'Jot down one reason for each side, then circle the one you can explain best.',
        'Ask yourself: who would be affected by this, and how?',
        'Think of a real time this came up for you and use it as your example.',
        'Ask yourself what the other side would say, and write down one answer to it.',
        'Say your opinion out loud in one sentence, then write that sentence down.'
      ],
      descriptive: [
        'Picture it and name one thing you can see, one you can hear, and one you can smell.',
        'Pick the smallest detail you can think of and describe only that.',
        'Ask yourself what you would notice first if you were seeing this for the first time.',
        'Think of something it looks or sounds like, and write that comparison.',
        'Jot down five words that belong to it, then use the best two in a sentence.'
      ],
      expository: [
        'Jot down the three most important things a beginner would need to know.',
        'Ask yourself what someone who knows nothing about this would ask first, then answer it.',
        'Think of one example you have seen or lived and use it to explain.',
        'List the main points on scrap paper, then number them in the order you will explain them.',
        'Say it out loud in your own words first, then write down what you said.'
      ],
      creative: [
        'Ask yourself: what does the main character want most, and what is in the way?',
        'Picture where the story happens and write down three things you can see there.',
        'Jot down the strangest thing that could happen next, then decide how a character would react.',
        'Decide who is in the story and what each one wants, then begin with the one who wants it most.',
        'Choose a first sentence that shows a character doing something, not just thinking.'
      ],
      response: [
        'Skim the text again and put a star next to the part you remember best.',
        'Ask yourself: which part of the text would I tell a friend about first?',
        'Find one sentence you could read aloud to show what you mean, and copy it.',
        'Ask yourself: what question would I ask the author if I could?',
        'Jot down three words that come to mind about the text, then pick one to explain.'
      ],
      analysis: [
        'Find the first and last paragraph or stanza and jot down one difference between them.',
        'Ask yourself: what does this detail show that the author never says outright?',
        'Underline two details that seem to point to the same idea.',
        'Ask yourself: what would be lost if the author had left this part out?',
        'Make a two-column list of what the text says and what it shows.'
      ],
      poetry: [
        'Picture your subject and jot down one thing you can see, one you can hear, and one you can touch.',
        'Ask yourself: what is it like, and could I say that with like or as?',
        'Start with one plain line about it, then add a detail on the next line.',
        'Count the lines or syllables the form needs and number your page before you begin.',
        'Jot down five words that belong to your subject, then use the best two in your first line.'
      ],
      cer: [
        'Say your claim to yourself in one sentence, then put it at the top of your page.',
        'Find two sentences in the text that back up your claim and put a star by each.',
        'Ask yourself: how does this piece of evidence prove my claim?',
        'Reread the question and circle the words that tell you what your claim must be about.',
        'Ask yourself: if someone disagreed, which sentence in the text would I show them?'
      ]
    },
    hs: {
      narrative: [
        'Picture the exact moment and write down one detail only you would remember.',
        'Ask yourself: what did I believe before this, and what did I believe after?',
        'Start with the line of dialogue or the thought that you can still hear.',
        'Pick the turning point first and write it alone, then add what came before and after.',
        'Ask yourself: what do I understand now that I did not understand then?'
      ],
      persuasive: [
        'Put your claim in one sentence, then list the two strongest reasons behind it.',
        'Ask yourself what the strongest objection to your claim is, then answer it.',
        'Find one concrete example, a number, a story, or a rule, that would convince a skeptic.',
        'Ask yourself who gains and who loses if you are right, and write down both.',
        'Say your position out loud in one sentence, then write that sentence down.'
      ],
      descriptive: [
        'Pick the one sense you have used least so far and write one detail for it.',
        'Choose a single object, sound, or gesture that stands for the whole and describe it closely.',
        'Ask yourself what is missing or out of place, and what that says about the whole.',
        'Jot down a comparison that surprises you, then test whether it holds.',
        'Zoom in on the smallest part of it and write one detail in exact, specific words.'
      ],
      expository: [
        'Put the one-sentence answer first, then list what a reader needs to follow it.',
        'Ask yourself what a reader who knows nothing about this would ask first, then answer it.',
        'Find one specific example, a date, a name, or a number, to anchor your explanation.',
        'List the causes or parts on scrap paper, then rank them by how much they matter.',
        'Ask yourself what is most often misunderstood about this, and start by correcting it.'
      ],
      creative: [
        'Ask yourself: what does the main character want most, and what stands in the way?',
        'Think of the most surprising thing a character could do next, then decide what it costs them.',
        'Picture the setting at one exact moment and write three details a reader could not guess.',
        'Choose the moment the story could not go back from, and write that scene first.',
        'Decide what your main character is hiding, then let one detail hint at it.'
      ],
      response: [
        'Reread the passage that stayed with you and mark the exact words that did it.',
        'Ask yourself: what does the text assume its reader already believes?',
        'Ask yourself: where did my understanding of the text change, and why?',
        'Copy the one line you would argue about, then jot down what it seems to say.',
        'Jot down one question the text raises and one place in it that hints at an answer.'
      ],
      analysis: [
        'Ask yourself: what would change if the author swapped one key word for another?',
        'Ask yourself: what does one word or choice in the text make a reader notice?',
        'Mark every place the image, word, or idea appears, then look at how it changes.',
        'List what the reader knows at the start and at the end, then name the moment between.',
        'Ask yourself: what would a reader miss if one key part came later in the text?'
      ],
      poetry: [
        'Pick one concrete image first, and build the poem outward from it.',
        'Ask yourself: where should the poem turn, and what changes after that line?',
        'Read your draft aloud and break each line where you naturally pause.',
        'Jot down ten exact nouns for your subject, then cross out the five most expected.',
        'Ask yourself: what one image should a reader still see after the poem ends?'
      ],
      cer: [
        'State your claim in one sentence that someone could reasonably disagree with.',
        'Rank your pieces of evidence and lead with the one that is hardest to argue with.',
        'Ask yourself: what does this quotation prove that my claim needs?',
        'Ask yourself: what would a skeptical reader say, and which evidence answers them?',
        'Cut any evidence you cannot connect to your claim in one sentence of reasoning.'
      ]
    }
  };

  global.WpgScaffoldData = { STARTERS: STARTERS, STUCK: STUCK };
})(typeof window !== 'undefined' ? window : globalThis);
