/* pwc-library.js — 069's exercise library. A plain script that publishes one
   global, `PwcLibrary`, so the page can list it and a pure-Node suite can
   import it and count it.

   Fifty-five exercises for grades 6-8: warm-up (15, dynamic), basketball (10),
   volleyball (10), soccer (10) and cool-down (10, static stretches held
   20-30 seconds). Each entry:

     { id, cat, emoji, name, instructions, tiers: [beginner, standard, advanced] }

   `instructions` is the cue a student reads on the card and carries one or two
   safety cues. Each tier is a short amount ("10 reps", "30 sec") of at most
   TIER_MAX characters, the same limit a shared link applies. The amounts are
   classroom guides a teacher can change on the card; they are not medical
   advice, not a fitness test and never a maximum effort. Nothing here is
   timed against a standard; the teacher decides what a class does. */
(function (global) {
  'use strict';

  var TIER_MAX = 30;

  var CATEGORIES = [
    { id: 'warmup', label: 'Warm-up (dynamic)' },
    { id: 'basketball', label: 'Basketball' },
    { id: 'volleyball', label: 'Volleyball' },
    { id: 'soccer', label: 'Soccer' },
    { id: 'cooldown', label: 'Cool-down (static stretches)' }
  ];

  function e(id, cat, emoji, name, instructions, t1, t2, t3) {
    return { id: id, cat: cat, emoji: emoji, name: name, instructions: instructions, tiers: [t1, t2, t3] };
  }

  var HOLD = ' Stretch until you feel a gentle pull, never pain. Breathe slowly and do not bounce.';

  var EXERCISES = [
    /* ---- warm-up: dynamic movement, 15 ---- */
    e('wu-jumping-jacks', 'warmup', '🤸', 'Jumping Jacks',
      'Feet together to feet apart, arms overhead each time. Land softly on the balls of your feet with knees slightly bent.',
      '20 sec', '30 sec', '40 sec'),
    e('wu-high-knees', 'warmup', '🏃', 'High Knees',
      'Jog in place, lifting knees toward hip height. Stay tall and land softly on the balls of your feet.',
      '20 sec', '30 sec', '40 sec'),
    e('wu-butt-kicks', 'warmup', '🏃', 'Butt Kicks',
      'Jog in place, kicking your heels back toward your seat. Keep your chest up and your steps light.',
      '20 sec', '30 sec', '40 sec'),
    e('wu-arm-circles', 'warmup', '🔁', 'Arm Circles',
      'Arms out to the sides, make small circles forward, then backward. Keep your shoulders relaxed and stand where no one is within arm reach.',
      '10 each way', '15 each way', '20 each way'),
    e('wu-walking-lunges', 'warmup', '🦵', 'Walking Lunges',
      'Step forward and lower until both knees bend, back knee just above the floor. Push up through your front heel and step the back foot through. Keep the front knee over your ankle and your chest tall.',
      '5 per leg', '8 per leg', '10 per leg'),
    e('wu-leg-swings', 'warmup', '🦵', 'Leg Swings',
      'Hold a wall for balance and swing one leg forward and back. Keep the swing smooth and controlled, never forced.',
      '8 per leg', '10 per leg', '12 per leg'),
    e('wu-inchworm', 'warmup', '🐛', 'Inchworm',
      'Bend and walk your hands out to a plank, then walk your feet up to your hands. Keep your knees soft and go only as far as feels comfortable.',
      '4 reps', '6 reps', '8 reps'),
    e('wu-skipping', 'warmup', '🏃', 'Skipping',
      'Skip forward with a tall body, swinging your arms opposite to your legs. Check that the path is clear and land softly.',
      '1 length', '2 lengths', '3 lengths'),
    e('wu-side-shuffle', 'warmup', '↔️', 'Side Shuffle',
      'Stay low with knees bent and slide sideways without crossing your feet. Keep your toes pointing forward and your eyes up.',
      '20 sec', '30 sec', '40 sec'),
    e('wu-torso-twists', 'warmup', '🔁', 'Torso Twists',
      'Feet shoulder-width apart, elbows bent, turn your upper body side to side. Turn gently and keep your hips facing forward.',
      '10 twists', '15 twists', '20 twists'),
    e('wu-bodyweight-squats', 'warmup', '🧍', 'Bodyweight Squats',
      'Feet shoulder-width apart, sit your hips back as if sitting in a chair, then stand tall. Keep your heels down and your knees in line with your toes.',
      '8 reps', '12 reps', '15 reps'),
    e('wu-carioca', 'warmup', '↔️', 'Carioca (Grapevine)',
      'Travel sideways, stepping the trailing foot in front, then behind. Start slowly, keep your eyes up and stay in your own lane.',
      '1 length', '2 lengths', '3 lengths'),
    e('wu-hip-circles', 'warmup', '🔁', 'Hip Circles',
      'Hands on hips, make slow circles with your hips one way, then the other. Keep your feet planted and your movement smooth.',
      '8 each way', '10 each way', '12 each way'),
    e('wu-knee-hugs', 'warmup', '🧍', 'Walking Knee Hugs',
      'Walk forward, pull one knee up toward your chest and hold it for a second, then step and switch. Stand tall, balance on one foot at a time and take your time.',
      '6 per leg', '8 per leg', '10 per leg'),
    e('wu-easy-jog', 'warmup', '🏃', 'Easy Jog',
      'Jog at a pace where you could still talk. Run the same direction as everyone else and watch for people around you.',
      '1 min', '2 min', '3 min'),

    /* ---- basketball, 10 ---- */
    e('bb-stationary-dribble', 'basketball', '🏀', 'Stationary Dribble',
      'Feet shoulder-width apart, knees bent, dribble at waist height with your fingertips and eyes up. Keep the ball in your own space.',
      '15 sec each hand', '25 sec each hand', '35 sec each hand'),
    e('bb-walking-dribble', 'basketball', '🏀', 'Walking Dribble',
      'Dribble with your fingertips while walking the length of the court, head up. If the ball gets away, stop and wait for a clear space before getting it.',
      '1 length', '2 lengths', '3 lengths'),
    e('bb-chest-pass', 'basketball', '🏀', 'Chest Pass',
      'Hold the ball at your chest, step toward your partner and push it out with your thumbs turning down. Partner catches with soft hands; stand an easy passing distance apart.',
      '10 passes', '15 passes', '20 passes'),
    e('bb-bounce-pass', 'basketball', '🏀', 'Bounce Pass',
      'Step toward your partner and push the ball so it bounces about two thirds of the way to them. Stand a comfortable distance apart and call your partner\'s name before you pass.',
      '10 passes', '15 passes', '20 passes'),
    e('bb-layup-steps', 'basketball', '🏀', 'Lay-Up Steps',
      'Take two steps, jump off the foot opposite your shooting hand and lay the ball up off the backboard. Land on both feet with knees bent, and wait for the shooter ahead to finish.',
      '3 each side', '5 each side', '8 each side'),
    e('bb-form-shooting', 'basketball', '🏀', 'Form Shooting',
      'Elbow under the ball, flick your wrist and hold your follow-through. Shoot from a close spot and only toward your own hoop.',
      '5 shots', '8 shots', '10 shots'),
    e('bb-defensive-slide', 'basketball', '🛡️', 'Defensive Slide',
      'Stay low with knees bent and slide sideways without crossing your feet, hands out. Keep your balance and stay under control.',
      '20 sec', '30 sec', '40 sec'),
    e('bb-pivot', 'basketball', '🏀', 'Pivot Practice',
      'Hold the ball close to your body and turn on the ball of one foot, keeping that pivot foot on the floor. Turn slowly and keep your eyes up.',
      '6 each foot', '8 each foot', '10 each foot'),
    e('bb-figure-eight', 'basketball', '🏀', 'Figure-Eight Ball Wrap',
      'Feet wide and knees bent, pass the ball from hand to hand around and between your legs in a figure eight. Start slowly and speed up only if you stay in control.',
      '15 sec', '25 sec', '35 sec'),
    e('bb-wall-rebound', 'basketball', '🏀', 'Wall Rebound and Catch',
      'Toss the ball off the wall, jump and catch it with two hands, then land on both feet with knees bent. Keep space between you and others.',
      '5 reps', '8 reps', '10 reps'),

    /* ---- volleyball, 10 ---- */
    e('vb-ready-stance', 'volleyball', '🏐', 'Ready Stance and Shuffle',
      'Feet shoulder-width apart, knees bent, weight on the balls of your feet, hands in front. Shuffle side to side without crossing your feet.',
      '15 sec', '25 sec', '35 sec'),
    e('vb-self-bump', 'volleyball', '🏐', 'Forearm Bump to Self',
      'Make a flat platform with your forearms and bump the ball gently up to yourself. Hit the ball on your forearms, not your hands. Stay in your own space and let a loose ball go.',
      '5 bumps', '10 bumps', '15 bumps'),
    e('vb-partner-pass', 'volleyball', '🏐', 'Partner Forearm Pass',
      'Pass the ball to your partner with a forearm bump and a smooth leg push. Pass in a high, easy arc and call "mine" when you go for the ball.',
      '8 passes', '12 passes', '16 passes'),
    e('vb-wall-pass', 'volleyball', '🏐', 'Wall Forearm Pass',
      'Stand a few steps from the wall and bump the ball so it comes back at about chest height. Keep your arms together and your knees bent, and let a loose ball go.',
      '8 passes', '12 passes', '16 passes'),
    e('vb-self-set', 'volleyball', '🏐', 'Overhead Set to Self',
      'Hold your hands above your forehead and push the ball up with your fingertips and legs. Keep your fingers relaxed, and use a softer ball if your fingers feel sore.',
      '5 sets', '8 sets', '12 sets'),
    e('vb-partner-set', 'volleyball', '🏐', 'Partner Set',
      'Set the ball to your partner so it floats up above their head. Face your partner and make the ball easy to catch.',
      '6 sets', '10 sets', '14 sets'),
    e('vb-underhand-serve', 'volleyball', '🏐', 'Underhand Serve',
      'Step with the foot opposite your hitting arm and swing straight through, striking the ball with the heel of your hand. Serve only when the other side is clear.',
      '5 serves', '8 serves', '10 serves'),
    e('vb-low-dig', 'volleyball', '🏐', 'Low Dig',
      'Partner tosses the ball low and to your side. Get your body low, make a platform and lift the ball up. Move your feet first and keep your arms still.',
      '5 digs', '8 digs', '10 digs'),
    e('vb-block-footwork', 'volleyball', '🏐', 'Block Footwork (No Ball)',
      'Shuffle along the net, jump straight up with your hands above your head and land on both feet with knees bent. Stay one step back so you never touch the net.',
      '4 jumps', '6 jumps', '8 jumps'),
    e('vb-approach-steps', 'volleyball', '🏐', 'Approach Steps (No Ball)',
      'Walk through the three-step approach (right-handers: left, right, left; left-handers: right, left, right) and swing your arms back and up. Practice at a walk first and keep the area in front of you clear.',
      '4 reps', '6 reps', '8 reps'),

    /* ---- soccer, 10 ---- */
    e('sc-inside-dribble', 'soccer', '⚽', 'Inside-Foot Dribble',
      'Use small touches with the inside of your foot and keep the ball close to your feet. Keep your head up and look for others around you.',
      '20 sec', '30 sec', '40 sec'),
    e('sc-outside-dribble', 'soccer', '⚽', 'Outside-Foot Dribble',
      'Use small touches with the outside of your foot, one foot, then the other. Keep the ball close and your head up.',
      '20 sec', '30 sec', '40 sec'),
    e('sc-toe-taps', 'soccer', '⚽', 'Toe Taps',
      'Tap the top of the ball lightly with the bottom of each foot in turn. Stay balanced, keep the taps light and stay in your own space.',
      '15 sec', '25 sec', '35 sec'),
    e('sc-inside-pass', 'soccer', '⚽', 'Inside-Foot Pass',
      'Plant your standing foot beside the ball, turn your kicking foot out and push the ball along the ground to your partner. Pass at an easy distance and follow through toward your partner.',
      '10 passes', '15 passes', '20 passes'),
    e('sc-trap', 'soccer', '⚽', 'Receiving and Trapping',
      'Let the ball come to you and cushion it with the inside of your foot so it stops close by. Pass gently, keep a clear space around you and watch the ball all the way onto your foot.',
      '8 traps', '12 traps', '16 traps'),
    e('sc-instep-shot', 'soccer', '⚽', 'Instep Shot',
      'Plant your standing foot beside the ball and strike the middle of the ball with your shoelaces, then follow through. Shoot only toward the target and when the area behind it is clear.',
      '5 shots', '8 shots', '10 shots'),
    e('sc-goalkeeper', 'soccer', '⚽', 'Goalkeeper Ready and Catch',
      'Stay low with knees bent and hands out in front. Partner rolls or tosses the ball softly; catch it with both hands behind it and bring it to your chest.',
      '5 saves', '8 saves', '10 saves'),
    e('sc-cone-weave', 'soccer', '⚽', 'Cone Weave Dribble',
      'Dribble in and out of a line of cones using both feet and small touches. Go at a pace where you keep control of the ball.',
      '1 trip', '2 trips', '3 trips'),
    e('sc-throw-in', 'soccer', '⚽', 'Throw-In',
      'Hold the ball with both hands behind your head, keep both feet on the ground and throw it over your head to your partner. Throw gently and at a comfortable distance.',
      '5 throws', '8 throws', '10 throws'),
    e('sc-jockey', 'soccer', '⚽', 'Jockey Defending',
      'Stand side-on to your partner and take small backward steps as they dribble slowly. Stay on your feet, keep your distance and do not tackle or grab.',
      '20 sec', '30 sec', '40 sec'),

    /* ---- cool-down: static stretches held 20-30 seconds, 10 ---- */
    e('cd-quad', 'cooldown', '🧘', 'Standing Quad Stretch',
      'Hold a wall or partner for balance, bend one knee and hold your foot behind you with the knee pointing down.' + HOLD,
      '20 sec each side', '25 sec each side', '30 sec each side'),
    e('cd-hamstring', 'cooldown', '🧘', 'Seated Hamstring Reach',
      'Sit with one leg straight and the other bent, then reach toward the toes of the straight leg with a flat back.' + HOLD,
      '20 sec each side', '25 sec each side', '30 sec each side'),
    e('cd-calf', 'cooldown', '🧘', 'Wall Calf Stretch',
      'Hands on a wall, one foot back with the heel flat on the floor and the back leg straight, then lean forward.' + HOLD,
      '20 sec each side', '25 sec each side', '30 sec each side'),
    e('cd-triceps', 'cooldown', '🧘', 'Overhead Triceps Stretch',
      'Raise one arm, bend the elbow behind your head and gently press the elbow with your other hand.' + HOLD,
      '20 sec each side', '25 sec each side', '30 sec each side'),
    e('cd-shoulder', 'cooldown', '🧘', 'Cross-Body Shoulder Stretch',
      'Bring one arm across your chest and gently hold it with the other arm. Keep your shoulders down and relaxed.' + HOLD,
      '20 sec each side', '25 sec each side', '30 sec each side'),
    e('cd-butterfly', 'cooldown', '🧘', 'Butterfly Stretch',
      'Sit with the soles of your feet together and your knees out to the sides. Sit up tall and let your knees relax.' + HOLD,
      '20 sec', '25 sec', '30 sec'),
    e('cd-side-reach', 'cooldown', '🧘', 'Side Reach',
      'Stand with feet apart, raise one arm overhead and lean gently to the other side. Keep both feet flat and face forward.' + HOLD,
      '20 sec each side', '25 sec each side', '30 sec each side'),
    e('cd-chest-opener', 'cooldown', '🧘', 'Chest Opener',
      'Stand tall, clasp your hands behind your back and gently lift your arms a little. Keep your chin level and your shoulders relaxed.' + HOLD,
      '20 sec', '25 sec', '30 sec'),
    e('cd-seated-twist', 'cooldown', '🧘', 'Seated Twist',
      'Sit tall with your legs crossed and turn your upper body gently to one side, hands on the floor or your knee, then switch sides.' + HOLD,
      '20 sec each side', '25 sec each side', '30 sec each side'),
    e('cd-hip-flexor', 'cooldown', '🧘', 'Kneeling Hip Flexor Stretch',
      'Kneel on a mat on one knee with the other foot forward, then gently press your hips forward. Keep your front knee over your ankle and your back straight.' + HOLD,
      '20 sec each side', '25 sec each side', '30 sec each side')
  ];

  function byCategory(cat) {
    return EXERCISES.filter(function (x) { return x.cat === cat; });
  }
  function byId(id) {
    for (var i = 0; i < EXERCISES.length; i++) if (EXERCISES[i].id === id) return EXERCISES[i];
    return null;
  }
  /** The three amounts as one line a card prints: "B 10 reps / S 15 reps / A 20 reps".
      Returns '' unless every tier has text. */
  function tierLine(tiers) {
    if (!Array.isArray(tiers) || tiers.length !== 3) return '';
    var t = tiers.map(function (x) { return String(x == null ? '' : x).trim(); });
    if (!t[0] || !t[1] || !t[2]) return '';
    return 'B ' + t[0] + ' / S ' + t[1] + ' / A ' + t[2];
  }
  /** Any value as a tiers array of three clipped strings, or null when all three are blank. */
  function cleanTiers(tiers) {
    if (!Array.isArray(tiers)) return null;
    var out = [0, 1, 2].map(function (i) {
      return String(tiers[i] == null ? '' : tiers[i]).replace(/\s+/g, ' ').trim().slice(0, TIER_MAX);
    });
    return out[0] || out[1] || out[2] ? out : null;
  }

  global.PwcLibrary = {
    TIER_MAX: TIER_MAX,
    CATEGORIES: CATEGORIES,
    EXERCISES: EXERCISES,
    byCategory: byCategory,
    byId: byId,
    tierLine: tierLine,
    cleanTiers: cleanTiers
  };
})(typeof window !== 'undefined' ? window : globalThis);
