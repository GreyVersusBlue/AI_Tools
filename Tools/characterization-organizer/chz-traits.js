/* chz-traits.js — the trait word bank of 105 Characterization Organizer (E21, AI-130).
   Publishes window.ChzTraits.

   Sixty character traits, twenty in each tone: positive, negative and mixed
   ("mixed" is a quality that can help or hurt a character, depending on the
   moment). The rules every entry keeps, which chz-traits.test.mjs holds:
     - a trait is a lasting quality of character, not a passing feeling (no
       angry, tired, excited) and not a description of how someone looks;
     - one adjective, lower case, no two entries the same word;
     - the meaning is at most eight words and does not use the word itself;
     - neutral across cultures: nothing that judges a group, a body or a belief.
   A teacher's own trait (typed on the page) is stored on the character, never
   added to this list. No teacher has read this list yet; a second model checked
   every word, meaning and tone (HISTORY.md, AI-130).

   Plain global script with no dependencies, so the Node suite runs it in a vm. */
(function (global) {
  'use strict';

  var TONES = ['positive', 'negative', 'mixed'];
  var TONE_LABEL = { positive: 'Positive', negative: 'Negative', mixed: 'Mixed (can help or hurt)' };

  function T(word, meaning, tone) { return { word: word, meaning: meaning, tone: tone }; }

  var LIST = [
    // positive
    T('determined', 'keeps trying and does not give up', 'positive'),
    T('honest', 'tells the truth even when it is hard', 'positive'),
    T('loyal', 'stands by friends and family through trouble', 'positive'),
    T('generous', 'gladly shares time, money or things', 'positive'),
    T('courageous', 'faces danger or fear and acts anyway', 'positive'),
    T('patient', 'waits calmly without complaining', 'positive'),
    T('compassionate', 'cares about others\' pain and wants to help', 'positive'),
    T('responsible', 'does what is expected without being reminded', 'positive'),
    T('curious', 'wants to learn and find things out', 'positive'),
    T('humble', 'does not brag or feel above others', 'positive'),
    T('resourceful', 'finds clever ways to solve problems', 'positive'),
    T('optimistic', 'expects good things to happen', 'positive'),
    T('considerate', 'thinks about how others will feel', 'positive'),
    T('hardworking', 'puts steady effort into every job', 'positive'),
    T('fair', 'treats everyone by the same rules', 'positive'),
    T('forgiving', 'lets go of grudges against others', 'positive'),
    T('wise', 'makes good judgments from knowledge and experience', 'positive'),
    T('polite', 'uses good manners and respectful words', 'positive'),
    T('friendly', 'warm, welcoming and easy to get along with', 'positive'),
    T('creative', 'comes up with new and original ideas', 'positive'),
    // negative
    T('stubborn', 'refuses to change their mind or plan', 'negative'),
    T('selfish', 'puts own wants ahead of others\' needs', 'negative'),
    T('dishonest', 'lies or cheats to get ahead', 'negative'),
    T('arrogant', 'acts as if better than everyone else', 'negative'),
    T('greedy', 'always wants more than a fair share', 'negative'),
    T('cruel', 'enjoys causing others pain', 'negative'),
    T('lazy', 'avoids work and effort whenever possible', 'negative'),
    T('careless', 'does not pay attention, so makes mistakes', 'negative'),
    T('rude', 'speaks or acts disrespectfully toward others', 'negative'),
    T('boastful', 'brags often about own successes', 'negative'),
    T('impatient', 'hates waiting and wants things right away', 'negative'),
    T('cowardly', 'runs from danger or hard choices', 'negative'),
    T('manipulative', 'tricks or pressures others into doing things', 'negative'),
    T('irresponsible', 'fails to keep duties or promises', 'negative'),
    T('bossy', 'always tells others what to do', 'negative'),
    T('vain', 'thinks too much about own looks', 'negative'),
    T('reckless', 'takes risks without thinking about danger', 'negative'),
    T('stingy', 'unwilling to share or spend', 'negative'),
    T('spiteful', 'tries to hurt people to get even', 'negative'),
    T('ungrateful', 'does not show thanks for help', 'negative'),
    // mixed
    T('reserved', 'quiet and slow to share thoughts', 'mixed'),
    T('ambitious', 'wants success very much and chases it', 'mixed'),
    T('cautious', 'thinks carefully about risks before acting', 'mixed'),
    T('competitive', 'always wants to win or be best', 'mixed'),
    T('proud', 'values own worth and achievements highly', 'mixed'),
    T('independent', 'prefers to do things without help', 'mixed'),
    T('sensitive', 'feels things deeply and notices others\' moods', 'mixed'),
    T('outspoken', 'says opinions openly, even unpopular ones', 'mixed'),
    T('serious', 'rarely jokes; treats things as important', 'mixed'),
    T('mysterious', 'keeps a lot about themselves secret', 'mixed'),
    T('protective', 'guards others from harm, sometimes too closely', 'mixed'),
    T('skeptical', 'doubts claims until shown proof', 'mixed'),
    T('idealistic', 'believes strongly in how things should be', 'mixed'),
    T('strict', 'expects rules to be followed exactly', 'mixed'),
    T('talkative', 'likes to chat and rarely stays quiet', 'mixed'),
    T('impulsive', 'acts quickly without stopping to think', 'mixed'),
    T('rebellious', 'pushes back against rules and authority', 'mixed'),
    T('practical', 'focuses on what is sensible and useful', 'mixed'),
    T('trusting', 'believes in others easily, sometimes too easily', 'mixed'),
    T('daring', 'willing to try bold, risky things', 'mixed')
  ];

  function byTone(tone) { return LIST.filter(function (t) { return t.tone === tone; }); }
  function find(word) {
    var w = String(word || '').trim().toLowerCase();
    for (var i = 0; i < LIST.length; i++) if (LIST[i].word === w) return LIST[i];
    return null;
  }

  global.ChzTraits = {
    TONES: TONES.slice(),
    TONE_LABEL: TONE_LABEL,
    list: function () { return LIST.map(function (t) { return { word: t.word, meaning: t.meaning, tone: t.tone }; }); },
    byTone: byTone,
    find: find
  };
})(typeof window !== 'undefined' ? window : globalThis);
