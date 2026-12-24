/* handoffs.js — cross-tool "Send to…", declared once. Path 6 P4. `window.Handoffs`.

   Before this file, three tools handed their work to another tool and each
   invented the mechanism on its own: 046 built 015's `?timeline=` link by
   hand, 056 built 028's `?worksheet=` link by hand, and 003 WRITES straight
   into 037's localStorage through rubric-builder/rb-gdv-handoff.js (040
   reads 039's storage the same way, in the other direction). Every one of
   them hard-coded the other tool's file name and its parameter, so a
   receiver that renamed either silently stranded the sender — and nothing
   on the site could list which tool sends to which. 046 and 056 are entries
   below now (Path 6 P4's rollout, 2026-09-24). The storage-shaped pair was
   decided the same day and HISTORY.md has the reasoning:

     003 -> 037 stays a same-device storage write and is NOT an entry. What
       it hands over is every student's name beside their rubric score. A
       link is a URL — it lives in history, on a clipboard, in an email —
       and a field travels in one only if it was written to be published
       (#248's rule). Grades were not. The rubric itself shares through
       003's own sheet; the scores never leave the device.
     039 -> 040 IS an entry (a word list is authored to be handed round),
       so the drill set's sheet can send it to 040's own `?deck=` importer.
       040's read-only "import from a drill set" pull stays beside it: it
       never writes 039's keys, so it cannot strand anything, and it is the
       one-click path on a device that already has both tools' data.

   The roster chain (006/007 -> 002 -> 022 -> 005, and 002 -> 087) was decided hop by hop
   on 2026-09-24, each against the same rule:

     006/007 -> 002 (roster -> groups) is NOT an entry. 002 already reads
       every saved class list through _shared/roster.js's picker, on the
       same device, with no URL at all. A link would put a class list into
       browser history only to move it between two tabs of one browser —
       the same trade 003 -> 037 declined. Across devices, 006's and 007's
       own roster links already exist and are a teacher's deliberate choice.
       (A different thing, added with Path 15 P5: 007's finished Team Draft IS
       an entry to 002 and to 020, because what travels is a result — team
       names and who is on each — not the class roster.)
     002 -> 022 (groups -> lab roles) IS an entry. It carries exactly what
       002's own sheet already publishes — group labels and who is in each —
       and nothing 002's sheet does not. 022 keeps the groups as made and
       hands out its roles; its role history, safety-contract status and
       keep-apart pairs never came from 002 and do not go back.
     002 -> 087 (groups -> Class Screen) IS an entry (G12, 2026-12-04). It
       carries the same labels and names as 002 -> 022 and nothing else; 087
       saves them as a new screen with a group display and a scoreboard, one
       team per group, after the teacher's own screens. The names live on in
       087's board until the year rollover strips them (br-rollover.js's
       cls-screen:state rule); the screen, its widgets and the team labels stay.
     022 -> 005 (lab groups -> seating) IS an entry, sent from 022's own
       button (no sheet row: 022 has no share sheet). Only the names and who
       sits with whom travel. Roles, role history, absences, who has not
       signed a safety contract, and keep-apart pairs do not: those are
       records about a student, not a seating plan written to be put up.

   053 -> 030 (a teacher's own trivia -> the question bank) IS an entry,
   the last of the rollout (2026-10-06). Questions a teacher wrote to hand
   round are what 053's sheet already shares, and nothing else travels. 030
   does not file the arrival silently the way the others do: the bank is one
   list every board draws on, so it shows what came and adds it only when
   the teacher says so.

   This file is that list. A handoff is one declared entry:

       { from:  'cognates-false-friends-builder',   the sender's slug
         to:    'vocab-flashcard-generator',        the receiver's slug
         label: 'Send to Vocabulary Flashcards',    the row in the share sheet
         note:  'every pair becomes a card',        the row's small print
         sent:  'Sent … in a new tab.',             what the sheet says after
         transform: function (state) { … } }       sender's state -> receiver's payload

   Two optional fields: `sheet: false` (no row in the share sheet; the page
   calls Handoffs.open() from a control of its own), and `maxLink` with
   `tooLong(built)`, the longest URL open() will open and the sentence it
   returns instead (see open(); 053 -> 030 and, since rank 90, 059 -> 065 set it). With those, an
   entry may set `file(payload)`, the payload as a file the receiver imports,
   which open() hands back with the refusal and the share sheet offers.

   The receiver's FILE and PARAMETER are not in the entry. They come from
   _shared/tool-registry.js: `file` is what every row has always carried, and
   `share.param` is the query parameter the receiver's own Share.receive()
   reads — declared on the registry row since P4, and checked against the
   page's source by Tools/share/test/handoffs.test.mjs, so the table cannot
   drift from the pages the way the three hand-rolled senders could. A
   handoff to a tool whose row has no `share` is refused at call time with
   the reason, because that tool cannot open the link it would be sent.

   The link is the receiver's ordinary share link: state-link.js encodes the
   transformed payload into `?<param>=` against the receiver's page, and the
   receiver saves the arrival exactly as it would a colleague's link — under
   a new name, never over anything. So there is no third format and no
   cross-tool storage key: one tool's export IS the other's documented
   import, which is the rule 046 and 056 already followed by hand.

   share.js reads this table when a page has loaded it: Share.open() adds one
   "Send to <tool>" row per entry whose `from` is the sheet's `tool`, after
   the four rows it always has. A page that loads share.js without this file
   simply has no Send rows; nothing here is required.

   Plain global script; see state-link.js for why not an ES module. */
(function (global) {
  'use strict';

  /** One line of 040's word list: "term: definition". A colon inside the
      term would split the card in the wrong place, so it is softened. */
  function wordLine(term, definition) {
    return String(term || '').replace(/:/g, '：').trim() + ': ' + String(definition || '').trim();
  }

  /** A place name as 015 would type it: no blank, no runaway length. */
  function clip(s, n) { return String(s == null ? '' : s).trim().slice(0, n); }

  /** A list of groups, each a list of names: blank names dropped, every name
      clipped, and a group with nobody left in it dropped. */
  function nameGroups(groups) {
    return (Array.isArray(groups) ? groups : []).map(function (g) {
      return (Array.isArray(g) ? g : []).map(function (n) { return clip(n, 100); }).filter(Boolean);
    }).filter(function (g) { return g.length; });
  }

  /* 005's room, as Tools/seating-chart/seating.mjs's ROOM has it. Only what a
     pod layout needs; 005's own repair pass clamps anything outside it. */
  var ROOM = { width: 1280, height: 900, deskW: 106, deskH: 70, top: 110 };

  /** One pod per group: two desks across (one for a group of one), as many
      rows as the group needs, the gaps 005's own "Add pod" leaves. Pods are
      laid left to right, four to a row (five past twelve groups), centred.
      Returns { desks, assign, students } with section-local ids. */
  function podSeating(groups) {
    var perRow = Math.max(1, Math.min(groups.length, groups.length > 12 ? 5 : 4));
    var podW = 2 * ROOM.deskW + 10;
    var gapX = perRow >= 5 ? 22 : 44;
    var startX = Math.max(30, Math.round((ROOM.width - (perRow * podW + (perRow - 1) * gapX)) / 2));
    var desks = [], assign = {}, students = [];
    var y = ROOM.top;
    for (var r = 0; r * perRow < groups.length; r++) {
      var tallest = 0;
      groups.slice(r * perRow, (r + 1) * perRow).forEach(function (g, c) {
        var cols = g.length > 1 ? 2 : 1;
        var x0 = startX + c * (podW + gapX);
        tallest = Math.max(tallest, Math.ceil(g.length / cols));
        g.forEach(function (name, i) {
          var desk = { id: 'd' + (desks.length + 1), x: x0 + (i % cols) * (ROOM.deskW + 10),
            y: y + Math.floor(i / cols) * (ROOM.deskH + 10), rot: 0, locked: false };
          var student = { id: 's' + (students.length + 1), name: name };
          desks.push(desk); students.push(student);
          assign[desk.id] = student.id;
        });
      });
      y += tallest * (ROOM.deskH + 10) - 10 + 44;
    }
    return { desks: desks, assign: assign, students: students };
  }

  var HANDOFFS = [
    {
      from: 'cognates-false-friends-builder',
      to: 'vocab-flashcard-generator',
      label: 'Send to Vocabulary Flashcards',
      note: 'every pair becomes a card',
      sent: 'Sent the list to the Vocabulary Flashcard Generator in a new tab. It is saved there as its own word list; editing it does not change this one.',
      /* A cognate is "target: english". A false friend is the trap on the
         back: "target: actual meaning (not "looksLike")". Blank targets are
         skipped rather than sent as empty cards. */
      transform: function (state) {
        var lines = [];
        (state && state.cognates || []).forEach(function (c) {
          if (c && String(c.target || '').trim()) lines.push(wordLine(c.target, c.english));
        });
        (state && state.falseFriends || []).forEach(function (f) {
          if (!f || !String(f.target || '').trim()) return;
          var def = String(f.actual || '').trim();
          if (f.looksLike) def += (def ? ' ' : '') + '(not “' + String(f.looksLike).trim() + '”)';
          lines.push(wordLine(f.target, def));
        });
        return {
          name: ((state && state.lang) ? state.lang + ' ' : '') + 'cognates & false friends',
          words: lines.join('\n')
        };
      }
    },
    {
      from: 'blank-map-generator',
      to: 'timeline-builder',
      label: 'Send places to Timeline Builder',
      note: 'each label becomes an event',
      sent: 'Sent the labelled places to the Timeline Builder in a new tab, as events dated year 0 — set each event’s real year there. It saves as its own timeline; editing it does not change this map.',
      /* 046's state for this entry is { name, places: [{ name, lat, lon }] }
         — the page works out each label's coordinates from its calibration
         (Share.mount's sendState), because only the map on screen knows its
         own size. Every event lands at year 0: dates are the one thing a
         map does not know, a teacher can see that 0 is a placeholder, and
         015 stacks same-year labels into rows so twenty arrive readable.
         Since Path 20 P4 a place may carry a whole-number `year` (the year of the time slice
         it was placed on); it becomes the event's yearStart, and a place with none stays at 0.
         Only a label's text and position travel — never the map image, its
         markers, regions or worksheet settings. */
      transform: function (state) {
        var places = (state && state.places || []).filter(function (p) {
          return p && clip(p.name, 200) && isFinite(p.lat) && isFinite(p.lon);
        });
        return {
          v: 1,
          name: clip(state && state.name, 200) || 'Places from a map',
          events: places.map(function (p, i) {
            var name = clip(p.name, 200);
            return {
              id: i + 1, track: 0, title: name, yearStart: Number.isInteger(p.year) && Math.abs(p.year) <= 100000 ? p.year : 0, yearEnd: null, category: null,
              place: { name: name, lat: Number(p.lat), lon: Number(p.lon) },
              displayDate: null, description: '', photo: null
            };
          }),
          eras: [],
          tracks: [{ id: 0, name: 'Track A' }],
          lineStyle: 'solid',
          compactLabels: true,
          scaleMode: 'linear'
        };
      }
    },
    {
      from: 'dbq-source-packet-builder',
      to: 'primary-source-analysis-generator',
      label: 'Send to Primary Source Analysis',
      note: 'one source becomes a worksheet',
      /* No row in the sheet: what travels is ONE source, chosen by the
         "Analysis worksheet →" button on that source's row, not the packet
         the sheet shares. The page calls Handoffs.open() itself. */
      sheet: false,
      sent: 'Sent the source to Primary Source Analysis in a new tab, as a SOAPSTone worksheet. It saves there as its own worksheet; editing it does not change this packet.',
      /* 056's state for this entry is { source: { title, text, citation },
         letter: 'Source A', packetTitle }. Text sources only — an uploaded
         image is base64 in the packet and never rides a link. Only the
         source's own words, title and citation travel; the packet's
         questions, rubric and other sources do not. SOAPSTone is 028's
         framework for written sources (OPTIC is its visual one). */
      transform: function (state) {
        var src = (state && state.source) || {};
        var letter = clip(state && state.letter, 40) || 'Source';
        var titled = clip(src.title, 300) || letter;
        var packetTitle = clip(state && state.packetTitle, 300) || 'DBQ packet';
        return {
          v: 1,
          name: titled + ' — ' + packetTitle,
          sourceTitle: titled,
          sourceType: 'document',
          sourceDescription: '',
          sourceText: String(src.text || ''),
          imageUrl: '',
          imageDataUrl: '',
          citationAuthor: '',
          citationDate: '',
          citationOrigin: clip(src.citation, 1000),
          lineNumbers: false,
          vocabSupport: '',
          readingSupportEnabled: false,
          readingSummary: '',
          readingParaphrase: '',
          framework: 'soapstone',
          notes: {},
          customQuestions: {},
          answerLines: 4,
          corroborationMode: false,
          sourceBTitle: '', sourceBType: 'photo', sourceBDescription: '', sourceBText: '',
          sourceBImageUrl: '', sourceBImageDataUrl: '',
          sourceBCitationAuthor: '', sourceBCitationDate: '', sourceBCitationOrigin: '',
          notesB: {}, comparisonNotes: {}
        };
      }
    },
    {
      from: 'vocab-conjugation-drill',
      to: 'vocab-flashcard-generator',
      label: 'Send to Vocabulary Flashcards',
      note: 'every word becomes a card',
      sent: 'Sent the vocabulary to the Vocabulary Flashcard Generator in a new tab. It is saved there as its own word list; editing it does not change this set.',
      /* 039's vocabulary is already "word: translation" per line, which is
         040's own format, so the words travel as typed (blank lines
         dropped). The verbs and their conjugation tables do not: a
         flashcard has two sides and a conjugation table is not a card. */
      transform: function (state) {
        var lines = String(state && state.vocabText || '').split('\n')
          .map(function (l) { return l.trim(); })
          .filter(Boolean);
        return {
          name: clip(state && state.name, 200) || 'Drill vocabulary',
          words: lines.join('\n')
        };
      }
    },
    {
      from: 'verb-conjugation-poster-generator',
      to: 'vocab-conjugation-drill',
      label: 'Send to Vocab & Conjugation Drill',
      note: 'the poster\u2019s verbs, with these forms',
      sent: 'Sent the poster\u2019s verbs to the Vocab & Conjugation Drill in a new tab, as a conjugation set with the forms as they are on the poster. It is saved there as its own set; editing it does not change this poster.',
      /* 079's state for this entry is the poster (page's sendState: panel tenses already
         turned into the tense's name). Each panel with a verb or a name is one drill entry; the
         forms ride along as typed on the poster, edits included, and are not recomputed. A
         poster in more than one language takes the first panel's. */
      transform: function (state) {
        var presets = { es: 'spanish', fr: 'french', de: 'german', it: 'italian', la: 'latin' };
        var panels = (state && Array.isArray(state.panels) ? state.panels : [])
          .filter(function (p) { return p && clip(p.verb || p.name, 100); });
        var persons = (state && Array.isArray(state.persons) ? state.persons : []).map(function (x) { return clip(x, 60); });
        var first = panels[0] || {};
        return {
          name: clip(state && state.title, 200) || 'Verbs from the poster',
          mode: 'conjugation',
          persons: persons,
          conjugations: panels.map(function (p, i) {
            return {
              id: 'pv' + (i + 1),
              infinitive: clip(p.verb || p.name, 100),
              tense: clip(p.tense, 40),
              forms: persons.map(function (_, j) { return clip(Array.isArray(p.forms) ? p.forms[j] : '', 100); }),
              irregular: false
            };
          }),
          langPreset: presets[first.lang || (state && state.lang)] || 'spanish'
        };
      }
    },
    {
      from: 'group-team-generator',
      to: 'lab-group-role-randomizer',
      label: 'Send to Lab Group & Role Randomizer',
      note: 'the same groups, with lab roles',
      sent: 'Sent the groups to the Lab Group & Role Randomizer in a new tab. They are saved there as a new lab class with roles handed out; editing it does not change this grouping.',
      /* 002's state for this entry is its own share payload, { v, title,
         groups: [{ label, members }] } — the sheet's getState. The same
         labels and names travel, and nothing else: 002's roster, keep-apart
         and keep-together rules, skill numbers and pairing memory stay. */
      transform: function (state) {
        var groups = (state && Array.isArray(state.groups) ? state.groups : []).map(function (g) {
          return { label: clip(g && g.label, 80), members: nameGroups([g && g.members])[0] || [] };
        }).filter(function (g) { return g.members.length; });
        return {
          v: 1,
          name: clip(state && state.title, 200) || 'Groups from the Group Generator',
          groups: groups
        };
      }
    },
    {
      from: 'group-team-generator',
      to: 'class-screen',
      label: 'Send to Class Screen',
      note: 'the groups, with a scoreboard',
      sent: 'Sent the groups to Class Screen in a new tab. They are saved there as a new screen with the groups and a scoreboard; editing it does not change this grouping.',
      /* The same cleaning as 002 -> 022: labels and names, a blank name and an
         empty group dropped. 087's own limits (20 groups, 12 names, shorter
         labels) are applied by its reader, which says what it left out. */
      transform: function (state) {
        var groups = (state && Array.isArray(state.groups) ? state.groups : []).map(function (g) {
          return { label: clip(g && g.label, 80), members: nameGroups([g && g.members])[0] || [] };
        }).filter(function (g) { return g.members.length; });
        return {
          v: 1,
          name: clip(state && state.title, 200) || 'Groups from the Group Generator',
          groups: groups
        };
      }
    },
    {
      from: 'group-team-generator',
      to: 'behavior-points-tracker',
      label: 'Send to Behavior & Points',
      note: 'the groups become this section\u2019s teams',
      sent: 'Sent the groups to Behavior & Points in a new tab. They become the current section\u2019s teams there, matched to its students by name; editing them there does not change this grouping.',
      /* The same cleaning as 002 -> 087: labels and names, a blank name and an
         empty group dropped. 008 takes two to eight groups (it refuses the
         whole link otherwise), matches names to the section's own students
         and lists the ones it does not have; it never adds a student. */
      transform: function (state) {
        var groups = (state && Array.isArray(state.groups) ? state.groups : []).map(function (g) {
          return { label: clip(g && g.label, 80), members: nameGroups([g && g.members])[0] || [] };
        }).filter(function (g) { return g.members.length; });
        return {
          v: 1,
          name: clip(state && state.title, 200) || 'Groups from the Group Generator',
          groups: groups
        };
      }
    },
    {
      from: 'lab-group-role-randomizer',
      to: 'seating-chart',
      label: 'Send to Seating Chart',
      note: 'each group sits together at a pod',
      /* No sheet row: 022 has no share sheet. Its "Seat these groups" button
         calls Handoffs.open() itself. */
      sheet: false,
      sent: 'Sent the groups to the Seating Chart Generator in a new tab, one pod of desks per group with everyone seated. It is added there as a new section; editing it does not change these groups.',
      /* 022's state for this entry is { name, groups: [[name, …], …] } — the
         names in each group of the last shuffle and nothing else. The result
         is a whole 005 section, which 005's ?section= importer adds beside
         the ones already there: a pod per group, seated in group order. */
      transform: function (state) {
        var seats = podSeating(nameGroups(state && state.groups));
        return {
          name: (clip(state && state.name, 180) || 'Lab class') + ' — lab groups',
          students: seats.students,
          apart: [],
          together: [],
          desks: seats.desks,
          assign: seats.assign,
          layouts: [],
          history: []
        };
      }
    },
    {
      from: 'name-picker',
      to: 'group-team-generator',
      label: 'Send teams to the Group / Team Generator',
      note: 'the drafted teams, as groups',
      /* No sheet row: 007's sheet shares a roster. The Team Draft board's own
         button calls Handoffs.open(). */
      sheet: false,
      sent: 'Sent the teams to the Group / Team Generator in a new tab. They are saved there as a new grouping; editing it does not change the draft.',
      /* 007's state for this entry is { name, teams: [{ name, picks }] } — the
         Team Draft's finished teams, which is a RESULT (a team name and who is
         on it), the same thing 002's own sheet publishes. It is not the class
         roster (which still reaches 002 through roster.js, not a link): no pick
         count, absence, flag, preferred name or history travels. Arrives as 002's
         ordinary ?groups= payload; 002 is unchanged. */
      transform: function (state) {
        var teams = (state && Array.isArray(state.teams) ? state.teams : []);
        var groups = teams.map(function (t, i) {
          return { label: clip(t && t.name, 80) || ('Team ' + (i + 1)), members: nameGroups([t && t.picks])[0] || [] };
        }).filter(function (g) { return g.members.length; });
        return {
          v: 1,
          title: clip(state && state.name, 200) || 'Team Draft',
          groups: groups
        };
      }
    },
    {
      from: 'name-picker',
      to: 'bracket-tournament-generator',
      label: 'Send teams to the Bracket Generator',
      note: 'a bracket with the teams as entrants',
      sheet: false,
      sent: 'Sent the teams to the Bracket / Tournament Generator in a new tab, as a bracket with the teams as entrants and their members listed. It is saved there as a new bracket; editing it does not change the draft.',
      /* Same state as above. The bracket is built by _shared/bracket.js's own
         buildBracket (no second builder), in the order the teams were drafted
         (seed mode 'asEntered', so the link is the same every time). Team names
         are the entrants and must be distinct, so a repeat gets " (2)"; the
         members go in the `members` field 020 already reads. A page that sends
         this must have loaded _shared/bracket.js. */
      transform: function (state) {
        if (!global.Bracket || typeof global.Bracket.buildBracket !== 'function') {
          throw new Error('handoffs.js needs _shared/bracket.js loaded to build a bracket');
        }
        var teams = (state && Array.isArray(state.teams) ? state.teams : []);
        var seen = Object.create(null), names = [], members = {};
        teams.forEach(function (t, i) {
          var base = clip(t && t.name, 60) || ('Team ' + (i + 1)), nm = base, n = 2;
          while (seen[nm.toLowerCase()]) nm = base + ' (' + (n++) + ')';
          seen[nm.toLowerCase()] = true;
          names.push(nm);
          var who = nameGroups([t && t.picks])[0] || [];
          if (who.length) members[nm] = who.map(function (w) { return w.slice(0, 60); }).slice(0, 40);
        });
        if (names.length < 2) throw new Error('A bracket needs at least two teams.');
        var b = global.Bracket.buildBracket((clip(state && state.name, 120) || 'Team Draft') + ' — Bracket', names, 'asEntered');
        if (Object.keys(members).length) b.members = members;
        return b;
      }
    },
    {
      from: 'cultural-trivia-card-generator',
      to: 'review-game-board',
      label: 'Send to Quiz / Review Game Board',
      note: 'your questions, for its bank',
      sent: 'Sent your questions to the Quiz / Review Game Board in a new tab. It shows what arrived and asks before adding anything to the question bank there; your trivia here does not change.',
      /* 053's state for this entry is its own share payload, { questions:
         [{ category, q, a }] }: the questions this teacher added, which is
         all its sheet shares (the built-in thirty are already on 030, as a
         read-only seed set). The result is the question bank's link shape
         (_shared/question-bank.js, LINKS): `q` and `a` become `prompt` and
         `answer`, and the category becomes the unit under the label a
         teacher reads ("Hispanic World"), as the seed set has it. No id
         travels: 053's ids are local to one browser, and the bank gives a
         question its id when it is added. Which built-ins are hidden, the
         filter and the card count stay on 053. */
      transform: function (state) {
        var labels = (global.CulturalTriviaBank && global.CulturalTriviaBank.CAT_LABELS) || {};
        var questions = [];
        (state && Array.isArray(state.questions) ? state.questions : []).forEach(function (row) {
          var prompt = clip(row && row.q, 2000), answer = clip(row && row.a, 2000);
          if (!prompt || !answer) return;
          var key = String(row.category == null ? '' : row.category);
          questions.push({
            prompt: prompt, answer: answer,
            unit: Object.prototype.hasOwnProperty.call(labels, key) ? String(labels[key]) : ''
          });
        });
        return { v: 1, from: 'cultural-trivia-card-generator', name: 'Custom trivia', questions: questions };
      },
      /* A teacher's list has no upper size and every question of it goes in
         the link, so this is the one entry with a bound. 7,500 characters is
         under the 8 KB request line common web servers take; it was not
         measured against the live host. The suites' own server refused a
         150-question link (about 17,000 characters) with an error page,
         which is how this was found. About fifty short questions fit. */
      maxLink: 7500,
      tooLong: function (built) {
        var n = built.payload.questions.length;
        return 'Your ' + n + ' questions make a link of ' + built.url.length.toLocaleString('en-US') +
          ' characters, and a link longer than about 7,500 may not open. Nothing was sent. ' +
          'Save them as a bank file instead, then import it on the Quiz / Review Game Board ' +
          '(Question Bank, then Share the bank).';
      },
      /* Past the bound, a FILE instead of a link (Devon, 2026-10-07: "yes,
         the file"). It is the bank file 030's "Share the bank" card already
         imports: the envelope QuestionBank.toJSON() writes (format
         'aplp-question-bank', version 1), holding the link's questions with
         the sender's slug in `sharedFrom` as fromLink() would set it. No id
         travels here either, so 030 adds each one as new and skips one it
         already has; the same file imported twice adds nothing. 053 does not
         load question-bank.js, so the envelope is written out here, and
         Tools/share/test/trivia-bank-file.test.mjs holds it to toJSON()'s.
         030 shows the file before it stores anything, as for any import. */
      file: function (payload) {
        return {
          name: 'custom-trivia-question-bank.json',
          mime: 'application/json',
          label: 'Save a bank file instead',
          saved: 'Saved as custom-trivia-question-bank.json. On the Quiz / Review Game Board, open Question Bank and import it under Share the bank; it shows what it would add before anything is stored.',
          text: JSON.stringify({
            format: 'aplp-question-bank', version: 1,
            title: payload.name, exported: new Date().toISOString(),
            questions: payload.questions.map(function (q) {
              return { prompt: q.prompt, answer: q.answer, unit: q.unit, sharedFrom: payload.from };
            })
          }, null, 2)
        };
      }
    },
    {
      from: 'scientific-method-planner',
      to: 'lab-report-template-builder',
      label: 'Start a lab report from this plan',
      note: 'the question, hypothesis, materials and procedure, filled in',
      /* No sheet row: 059 has no share sheet. Its "Start a lab report" button calls Handoffs.open() itself. */
      sheet: false,
      sent: 'Started a lab report in the Lab Report Template Builder in a new tab, with this plan’s question, hypothesis, materials and procedure filled in. It saves there as its own template; editing it does not change this plan.',
      /* 059's state for this entry is its own plan, { title, question, hypIf, hypThen, hypBecause,
         varIndependent, varDependent, controlled, materials, procedure } (the lists hold { text }).
         The result is 065's template shape, which its ?template= importer saves beside what is there,
         under a free name: the title is the name and the heading, the question is the objective,
         and the hypothesis fills the Hypothesis prompt as "If …, then …, because …" with ____ for
         a part not written yet. Materials and procedure go across as they are, blank rows dropped.
         Left out on purpose: the variables, which 065 has no field for (its data table's columns are
         the teacher's to set), and every field a plan does not have (columns, observations prompt,
         conclusion questions, which packet a section prints in): 065 fills those from its generic
         lab when a link omits them. Nothing about a student is in a plan, so nothing is cut.
         S24 (AI-167): a plan's optional `trials` (a whole number 1-10, as EdpFair.trialsOf reads it)
         becomes dataRows, one blank row per trial. A plan with a `measure` written sends the generic
         lab's columns with a number column "Measurement" between them; its units are a trailing
         "(unit)" on the measure, or else on the dependent variable. The words of the measure and of
         the variable stay on the plan, as before. A plan with neither field sends what it always did. */
      transform: function (state) {
        function lines(list) {
          return (Array.isArray(list) ? list : []).map(function (x) { return clip(x && x.text, 300); })
            .filter(Boolean).slice(0, 40).map(function (t) { return { text: t }; });
        }
        var title = clip(state && state.title, 200);
        var blank = '____';
        var hyp = 'If ' + (clip(state && state.hypIf, 300) || blank) + ', then ' + (clip(state && state.hypThen, 300) || blank) +
          ', because ' + (clip(state && state.hypBecause, 400) || blank) + '.';
        var out = {
          v: 1,
          from: 'scientific-method-planner',
          name: title || 'Lab report from an experiment plan',
          title: title,
          objective: clip(state && state.question, 600),
          hypothesisPrompt: hyp,
          materials: lines(state && state.materials),
          procedure: lines(state && state.procedure)
        };
        var trials = Number(state && state.trials);
        if (state && state.trials !== '' && state.trials != null && isFinite(trials) &&
            Math.floor(trials) === trials && trials >= 1 && trials <= 10) out.dataRows = trials;
        var measure = clip(state && state.measure, 300);
        if (measure) {
          var unitOf = function (t) { var m = String(t || '').match(/\(([^()]{1,20})\)\s*$/); return m ? m[1].trim() : ''; };
          var units = unitOf(measure) || unitOf(clip(state && state.varDependent, 300));
          var col = { text: 'Measurement', type: 'number' };
          if (units) col.units = units;
          out.columns = [{ text: 'Trial', type: 'number' }, col, { text: 'Observation', type: 'text' }];
        }
        return out;
      },
      maxLink: 7500,
      tooLong: function (built) {
        return 'This plan makes a link of ' + built.url.length.toLocaleString('en-US') +
          ' characters, and a link longer than about 7,500 may not open. Nothing was sent. ' +
          'Shorten the longest materials or procedure steps and try again.';
      }
    },
    {
      from: 'data-chart-builder',
      to: 'lab-report-template-builder',
      label: 'Start a lab report from this table',
      note: 'the table’s columns, as a blank data table; no values',
      /* S23 (2026-12-05). A row in 038's share sheet: what it sends is built from the chart the sheet shares. */
      sheet: true,
      sent: 'Started a lab report in the Lab Report Template Builder in a new tab, with this table’s columns as its blank data table. It saves there as its own template; none of the values went with it.',
      /* 038's state is its share payload, { data, hasHeaders, title, ... }: `data` is the pasted text.
         The first line is the header row (tab, then semicolon, then comma, the first one it holds;
         PasteTable.pickDelimiter when the page has it). Each header becomes a column: "Rainfall (cm)"
         is the text "Rainfall" with units "cm", and a column whose every filled cell below is a
         number is a number column. dataRows is the number of rows under the header, at most 20,
         065's own bound. The chart's title is the template's name and heading. At most 12 columns.
         Left out on purpose: every value in the table. 065's data table is blank, for a class to
         fill in, and a pasted table may hold names, which a link must not carry. A table with
         "First row is headers" unticked has no names for its columns: they go as "Column 1" and on.
         An empty `data` sends no columns, so 065 keeps its generic table. */
      transform: function (state) {
        var PT = global.PasteTable;
        var text = String(state && state.data || '');
        var lines = text.split(/\r?\n/).filter(function (l) { return l.trim() !== ''; });
        var title = clip(state && state.title, 200);
        var out = { v: 1, from: 'data-chart-builder', name: title || 'Lab report from a data table', title: title };
        if (!lines.length) return out;
        var cands = ['\t', ';', ','];
        var delim = PT ? PT.pickDelimiter(lines[0], { candidates: cands, fallback: ',' })
          : (cands.filter(function (c) { return lines[0].indexOf(c) !== -1; })[0] || ',');
        function cells(line) {
          return PT ? PT.splitLine(line, delim) : line.split(delim).map(function (c) { return c.trim(); });
        }
        function isNum(v) {
          if (PT) return PT.toNumber(v) !== null;
          var c = String(v).replace(/[,\s%$]/g, '');
          return !!c && /^-?\d*\.?\d+$/.test(c);
        }
        var headed = !(state && state.hasHeaders === false);
        var rows = lines.map(cells);
        var head = headed ? rows[0] : [];
        var body = headed ? rows.slice(1) : rows;
        var width = Math.max.apply(null, rows.map(function (r) { return r.length; }));
        var columns = [];
        for (var i = 0; i < Math.min(width, 12); i++) {
          var name = clip(head[i], 80) || ('Column ' + (i + 1));
          var units = '';
          var m = name.match(/^(.*?)\s*\(([^()]{1,20})\)$/);
          if (m && m[1].trim()) { name = m[1].trim(); units = m[2].trim(); }
          var filled = body.map(function (r) { return String(r[i] == null ? '' : r[i]).trim(); }).filter(Boolean);
          var col = { text: name, type: filled.length && filled.every(isNum) ? 'number' : 'text' };
          if (units) col.units = units;
          columns.push(col);
        }
        out.columns = columns;
        out.dataRows = Math.max(1, Math.min(body.length, 20));
        return out;
      },
      maxLink: 7500,
      tooLong: function (built) {
        return 'This table makes a link of ' + built.url.length.toLocaleString('en-US') +
          ' characters, and a link longer than about 7,500 may not open. Nothing was sent. ' +
          'Shorten the column headings and try again.';
      }
    },
    {
      from: 'citation-generator',
      to: 'cer-paragraph-builder',
      label: 'Use as evidence in CER Builder',
      note: 'up to three in-text citations, as the source of each piece of evidence',
      /* WE20 (2026-12-14). No sheet row: 082's share sheet shares the whole list, and this entry
         sends only the citations the teacher ticked, so 082 calls Handoffs.open() from a button
         of its own. 082's state for this entry is { intext: [plain in-text citations] }, which
         the page builds from CgFormat.intext() (MLA's and APA's parenthetical; Chicago has no
         in-text form and is not offered). The result is 111's paragraph record: three evidence
         rows at most, each with `source` set and `text` left empty for the writer to fill. The
         outer parentheses come off, because 111 puts the source in parentheses of its own
         ("... (Smith 45)."). Left out on purpose: the reference list, every annotation and
         every field of the source, which 111 has no place for. 111 saves the arrival as a new
         paragraph and never over one. A second entry to the Essay Planner waits for WE03. */
      sheet: false,
      sent: 'Opened the CER Builder in a new tab with each citation as the source of a piece of evidence. It saves there as a new paragraph; write the evidence beside each source.',
      transform: function (state) {
        var list = (state && Array.isArray(state.intext)) ? state.intext : [];
        var evidence = list.map(function (t) {
          var s = clip(t, 400).replace(/\s+/g, ' ');
          var m = /^\((.*)\)$/.exec(s);
          return clip(m ? m[1] : s, 200);
        }).filter(Boolean).slice(0, 3).map(function (src) { return { text: '', source: src }; });
        return { v: 1, from: 'citation-generator', name: 'Evidence from citations', claim: '', evidence: evidence.length ? evidence : [{ text: '', source: '' }] };
      }
    },
    {
      from: 'civilization-comparison-chart',
      to: 'historical-trading-card-maker',
      label: 'Make trading cards',
      note: 'one card for each civilization on the chart',
      /* WH22 (AI-392, 2026-12-16). No sheet row: 096 has no share sheet; its "Make trading cards"
         button calls Handoffs.open() itself. 096's state for this entry is { civs: [{ name, dates,
         geography, achievements }] }: the civilizations on the chart, in chart order, each with two
         of its built-in GRAPES cells (3 to 7 of them; the transform keeps 7 at most). The result is
         064's own share payload ({ v, name, cards }, the shape its Share button sends and
         HtcmStore.repairCard() reads; the spec's [label, value] stat pairs and top-level rarity are
         the sample-deck shape, which repairCard() would have emptied): a card per civilization, its
         dates as the one stat, the geography and achievements cells as the facts on the back, epic
         rarity, no stars, no photo and the deck's theme; and the deck's settings, 064's reference
         size (3.5 x 5 in, four to a page) on the classic theme. Two cells, not the spec's three
         with politics, and the reference size, not the standard 2.5 x 3.5 in: measured (AI-392),
         three cells of up to 28 words overflow a standard back for 13 of the 15 and a reference
         back for one, and two overflow a standard back for 7 of the 15 under DejaVu Sans (CI's
         font). Two on a reference card fit all fifteen under both fonts (test:civ-chart-pack2).
         A teacher can still pick the smaller size in 064; its own badge says when stats clip.
         064 saves the arrival as a new deck, "Civilizations from 096" (with " (shared)" added when
         that name is taken), and never over one. Nothing about a student exists in 096 to travel. */
      sheet: false,
      sent: 'Opened these civilizations in the Trading Card Maker in a new tab. They are saved there as a new deck; editing it does not change this chart.',
      transform: function (state) {
        var cards = (Array.isArray(state && state.civs) ? state.civs : []).slice(0, 7).map(function (c) {
          var name = clip(c && c.name, 100);
          if (!name) return null;
          var dates = clip(c.dates, 100);
          return {
            name: name,
            image: null,
            stats: dates ? [{ label: 'Dates', value: dates }] : [],
            facts: [c.geography, c.achievements].map(function (f) { return clip(f, 400); }).filter(Boolean),
            meta: { rarity: 'epic', setName: '', cardNo: 0, setSize: 0, stars: 0 },
            theme: null
          };
        }).filter(Boolean);
        return { v: 1, name: 'Civilizations from 096', settings: { size: 'reference', theme: 'classic' }, cards: cards };
      }
    }
  ];

  /* WS01 (2026-12-15): a simulation's run -> 038 Data Chart Builder. One entry per sim, built from
     this one list so the transform is written once. A sim calls SimKit.mountData(), whose "Open in Data
     Chart Builder" calls Handoffs.open() with { tsv, columns, chartType, title, yLabel }: `tsv` is
     SimKit.table()'s text, a header row ("Time (s)", "Velocity (m/s)") and at most 200 rows of numbers,
     the first column the x. The result is 038's own share payload: the table as its pasted text, the
     header row on, a line or a scatter chart, the sim's title and y-axis name, and the columns chosen so
     the chart is drawn at once: x the first column, y the second and every other column an extra y
     (a scatter), or the first column the categories and every other a value (a line), with no value
     written on each of up to 200 points. A run against time is a scatter: 038's line chart spaces
     its x values as categories and writes every one under the axis. Nothing else
     travels: no setup, no prediction and nothing about a student (a sim has none). 038 fills its box
     and draws; it saves nothing until the teacher does. Part (a) wired 140; part (b) adds 144, 146, 139 and 114,
     each with its button on its page (nothing here changes with the sim: the page names its own columns). */
  var SIM_TO_CHART = ['forces-and-motion', 'energy-skate-ramp', 'natural-selection', 'states-of-matter', 'wave-explorer'];
  SIM_TO_CHART.forEach(function (slug) {
    HANDOFFS.push({
      from: slug,
      to: 'data-chart-builder',
      sheet: false,
      label: 'Open in Data Chart Builder',
      note: 'the run\u2019s numbers as a table',
      sent: 'Opened this run\u2019s numbers in Data Table \u2192 Chart Builder in a new tab. It does not save there until you save it.',
      transform: function (state) {
        var data = String(state && state.tsv || '').slice(0, 20000);
        var width = Math.max(0, Math.min(12, Math.floor(Number(state && state.columns)) || 0));
        var rest = [];
        for (var i = 2; i < width; i++) rest.push(i);
        var values = [];
        for (var j = 1; j < width; j++) values.push(j);
        return {
          data: data,
          hasHeaders: true,
          showValues: false,
          chartType: state && state.chartType === 'scatter' ? 'scatter' : 'line',
          title: clip(state && state.title, 80),
          yLabel: clip(state && state.yLabel, 60),
          categoryCol: 0,
          valueCols: values,
          scatterX: 0,
          scatterY: 1,
          scatterYs: rest
        };
      },
      maxLink: 7500,
      tooLong: function (built) {
        return 'This run makes a link of ' + built.url.length.toLocaleString('en-US') +
          ' characters even with fewer rows, and a link longer than about 7,500 characters may not open. Nothing was sent. ' +
          'Use Copy as table and paste it into Data Table \u2192 Chart Builder instead.';
      }
    });
  });

  /* WS22 (2026-12-15): a simulation's word box -> 040 Vocabulary Flashcards. One entry per sim with a word
     box (095, 102, 103, 104, 114, 126, 127, 140, 142), written once. A sim calls SimKit.mountWords(), which
     sends { title, words: [{ term, definition }] }: the page's current word box, each word with a short
     definition from SimVocab (or the page's own, for 095 and 104, whose words come from their data files).
     The transform is 040's own share payload, { name, words }: the list named "<sim title> words" and one
     "term: definition" line a word (wordLine), a word with no definition as "term: " so 040 shows it blank.
     Nothing else travels: no setup, no prediction, nothing about a student (a sim has none). 040 saves the
     arrival as its own list and never over one of the teacher's; this file writes nothing there. Part 1
     wires 126, 140 and 114; the other six pages get their button in part 2. */
  var SIM_TO_WORDS = ['cycle-stepper', 'moon-phases', 'punnett-square', 'cell-explorer', 'wave-explorer',
    'density-buoyancy', 'plate-boundaries', 'forces-and-motion', 'seasons-and-tilt'];
  SIM_TO_WORDS.forEach(function (slug) {
    HANDOFFS.push({
      from: slug,
      to: 'vocab-flashcard-generator',
      sheet: false,
      label: 'Make flashcards from these words',
      note: 'every word with a short definition',
      sent: 'Opened these words in Vocabulary Flashcards in a new tab. They are saved there as their own word list; editing it does not change this sim.',
      transform: function (state) {
        var words = (Array.isArray(state && state.words) ? state.words : []).slice(0, 60).map(function (w) {
          var term = clip(w && w.term, 100);
          return term ? wordLine(term, clip(w && w.definition, 300)) : '';
        }).filter(Boolean);
        var title = clip(state && state.title, 150);
        return { name: title ? title + ' words' : 'Simulation words', words: words.join('\n') };
      }
    });
  });

  /* WS19 (2026-12-16): a simulation -> 059 Experiment Design Planner, "Plan an experiment from this sim". One
     entry per sim, written once. A sim calls SimKit.mountPlan(), whose dialog asks what to change and what to
     measure, and sends { title, question, varIndependent, varDependent, controlled }: the sim's title, the
     question "How does <change> affect <measure>?", the two variables' names with their units, and the sim's
     other settings as written ("Push force: 10.0 N") for the controlled variables. The transform is 059's own
     ?plan= payload, { v: 1, from, name, title, question, varIndependent, varDependent, controlled }: every text
     clipped (title 200, question 300, the rest 120), at most 12 controlled. Nothing else travels: no readout, no
     run, no prediction, nothing about a student (a sim has none). 059 saves the arrival as a new plan "From
     <sim title>" and never over a stored one; this file writes nothing there. Part 1 wired 140; part 2 (AI-397)
     added 126, 144 and 114 by adding their slugs to this list and a button on each page. */
  var SIM_TO_PLAN = ['forces-and-motion', 'density-buoyancy', 'energy-skate-ramp', 'wave-explorer'];
  SIM_TO_PLAN.forEach(function (slug) {
    HANDOFFS.push({
      from: slug,
      to: 'scientific-method-planner',
      sheet: false,
      label: 'Plan an experiment from this sim',
      note: 'a question, the two variables and the other settings',
      sent: 'Opened a new plan in the Experiment Design Planner in a new tab, with the question, the two variables and the other settings filled in. It saves there as its own plan; your other plans are not changed.',
      transform: function (state) {
        var controlled = (Array.isArray(state && state.controlled) ? state.controlled : [])
          .map(function (t) { return clip(t, 120); }).filter(Boolean).slice(0, 12);
        return {
          v: 1,
          from: slug,
          name: clip(state && state.title, 100),
          title: clip(state && state.planTitle, 200),
          question: clip(state && state.question, 300),
          varIndependent: clip(state && state.varIndependent, 120),
          varDependent: clip(state && state.varDependent, 120),
          controlled: controlled
        };
      }
    });
  });

  /* WM15 (AI-471, 2026-12-23): 099 Function Machine -> 110 Slope & Line Explorer, "Graph it in Slope &
     Line Explorer". 099 shows the button only after its last reveal and only for a straight rule (levels 1, 2
     and 4, or two machines put together), and sends `points`: [[x, y], ...], whole numbers within 10 of zero
     on the line, the class's own inputs first (099's core, linePoints()). The transform keeps the first two
     with different inputs as 110's own share payload, { a: [x1, y1], b: [x2, y2] }. 110 sets line 1 only, says
     so on the page and offers an Undo; its second line, its settings and its saved choices are not touched.
     Nothing about a student exists in 099 to travel. */
  HANDOFFS.push({
    from: 'function-machine',
    to: 'slope-line-explorer',
    sheet: false,
    label: 'Graph it in Slope & Line Explorer',
    note: 'a line through two of its points',
    sent: 'Opened the line in Slope & Line Explorer in a new tab, as line 1. Its second line and your other choices there are not changed.',
    transform: function (state) {
      var good = (Array.isArray(state && state.points) ? state.points : []).filter(function (p) {
        return Array.isArray(p) && p.length === 2 && isFinite(p[0]) && isFinite(p[1]) && Math.abs(p[0]) <= 10 && Math.abs(p[1]) <= 10;
      }).map(function (p) { return [Number(p[0]), Number(p[1])]; });
      var a = good[0] || null;
      var b = null;
      for (var i = 1; i < good.length && a; i++) if (good[i][0] !== a[0]) { b = good[i]; break; }
      return { a: a, b: b };
    }
  });
  /* WM21 (AI-474, 2026-12-23): five math generators -> 030 Quiz / Review Game Board, "Add to question bank".
     026 Math Drill Generator, 061 Fraction / Decimal / Percent Drill Generator, 066 Find the Mistake, 081 Word
     Problem Warm-Up and 098 Pythagorean Explorer each have a button of their own beside Print (no share-sheet row:
     `sheet: false`). Each page builds, from the sheet on screen NOW (its seed, its edits, the version shown), the
     state { name, items: [{ prompt, answer, unit }] } with a plain-text prompt that stands ALONE (the directions are in
     it, no blank to fill in) and the answer in the form the sheet's key uses. The transform makes 030's link shape
     (_shared/question-bank.js, LINKS): { v, from, name, questions } with the template label as the unit and the tags
     `math` and the template key. Nothing is stored by the sender; 030 shows what arrived and stores it, and a named set
     of it, only when the teacher presses Add there. A sheet too long for one link goes the bank-file way (053's), with
     the sentence that says so. A page calls Handoffs.bankButton() for the name box and the file button. */
  var BANK_MAX = 500;            // what QuestionBank.LINK.questions reads; more would be cut by the receiver
  var BANK_FORMAT = 'aplp-question-bank';   // QuestionBank.FORMAT; math-bank-senders.test.mjs holds the file to toJSON()'s
  var BANK_MAX_LINK = 7500;      // 053 -> 030's bound: under the 8 KB request line

  /** How many of the first problems of `built` (an open() result for a bank entry) fit in one link: measured, by binary search. */
  function bankFit(built) {
    var qs = built.payload.questions, base = built.url.split('?')[0], param = built.target.share.param, lo = 0, hi = qs.length - 1;
    function fits(k) {
      var p = {}, key;
      for (key in built.payload) p[key] = built.payload[key];
      p.questions = qs.slice(0, k);
      return global.StateLink.buildShareUrl(param, p, { base: base }).length <= BANK_MAX_LINK;
    }
    while (lo < hi) { var mid = Math.ceil((lo + hi) / 2); if (fits(mid)) lo = mid; else hi = mid - 1; }
    return lo;
  }

  /** A text from a sender: strings and finite numbers only, clipped, never markup-interpreted (030 shows text as text). */
  function bankText(v, n) {
    if (typeof v === 'number' && isFinite(v)) v = String(v);
    return typeof v === 'string' ? clip(v.replace(/\s+/g, ' '), n) : '';
  }

  /** The link payload for a sheet of questions. Throws an Error whose message is the sentence to show. */
  function bankPayload(from, state) {
    var items = state && Array.isArray(state.items) ? state.items : null;
    if (!items) throw new Error('There is no sheet to send yet.');
    var questions = [];
    items.forEach(function (it) {
      if (!it || typeof it !== 'object') return;
      var prompt = bankText(it.prompt, 2000), answer = bankText(it.answer, 2000);
      if (!prompt || !answer) return;
      var tags = ['math'];
      (Array.isArray(it.tags) ? it.tags : []).forEach(function (t) {
        t = bankText(t, 60);
        if (t && tags.indexOf(t) === -1 && tags.length < 6) tags.push(t);
      });
      questions.push({ prompt: prompt, answer: answer, unit: bankText(it.unit, 120), tags: tags });
    });
    if (!questions.length) throw new Error('There is no problem on this sheet to send yet.');
    if (questions.length > BANK_MAX) throw new Error('A sheet of ' + questions.length + ' problems is more than the ' + BANK_MAX + ' questions a link can bring. Make a shorter sheet.');
    return { v: 1, from: from, name: bankText(state.name, 120) || 'Math problems', questions: questions };
  }

  function bankEntry(def) {
    return {
      from: def.from,
      to: 'review-game-board',
      sheet: false,
      label: 'Add to question bank',
      note: 'this sheet’s problems and answers, for the Quiz / Review Game Board',
      sent: 'Opened the Quiz / Review Game Board in a new tab. It shows the problems and answers that arrived and adds nothing to your question bank until you press the button there; this sheet here does not change.',
      /* The page's state is { name, items: [{ prompt, answer, unit, tags? }] } (see above). Plain text only: a stacked
         fraction is "3/4", an exponent a raised digit, and an answer the key's own text. */
      transform: function (state) { return bankPayload(def.from, state); },
      maxLink: BANK_MAX_LINK,
      tooLong: function (built) {
        var n = built.payload.questions.length, fit = bankFit(built);
        return 'These ' + n + ' problems make a link of ' + built.url.length.toLocaleString('en-US') +
          ' characters, and a link longer than about 7,500 may not open. Nothing was sent. ' +
          (fit ? 'The first ' + fit + ' of them fit in one link, so a shorter sheet of this kind will go by link. ' : 'Not even one of them fits in a link. ') +
          'Or save them as a bank file: it brings the questions only, not a set (the name is not kept), so import it on the Quiz / Review Game Board ' +
          '(Question Bank, then Share the bank) and make the set there.';
      },
      /* The bank file 030 imports (053's way): the envelope QuestionBank.toJSON() writes, the link's questions with the
         sender in `sharedFrom`. No id travels, so a question the bank already has is skipped and the same file twice
         adds nothing; the sheet's name is the file's title. 030 shows what it would add before storing anything. */
      file: function (payload) {
        var base = String(def.from).replace(/-generator$/, '') + '-question-bank.json';
        return {
          name: base,
          mime: 'application/json',
          label: 'Save a bank file instead (questions only, no set)',
          saved: 'Saved as ' + base + '. It holds the questions only, not the set. On the Quiz / Review Game Board, open Question Bank and import it under Share the bank; it shows what it would add before anything is stored. Make the set there.',
          text: JSON.stringify({
            format: BANK_FORMAT, version: 1,
            title: payload.name, exported: new Date().toISOString(),
            questions: payload.questions.map(function (q) {
              return { prompt: q.prompt, answer: q.answer, unit: q.unit, tags: q.tags, sharedFrom: payload.from };
            })
          }, null, 2)
        };
      }
    };
  }
  ['math-drill-generator', 'fraction-decimal-percent-drill-generator', 'math-find-the-mistake-generator',
   'word-problem-warmup-generator', 'pythagorean-explorer'].forEach(function (slug) { HANDOFFS.push(bankEntry({ from: slug })); });

  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  /** "Two-Step Equations — Dec 23": the name prefilled in the box, from the sheet's title and the day. */
  function bankName(title, when) {
    when = when || new Date();
    var t = bankText(title, 90) || 'Math problems';
    return t + ' — ' + MONTHS[when.getMonth()] + ' ' + when.getDate();
  }

  var bankStyled = false;
  function bankStyle(doc) {
    if (bankStyled || doc.getElementById('bankSendStyle')) { bankStyled = true; return; }
    bankStyled = true;
    var st = doc.createElement('style');
    st.id = 'bankSendStyle';
    st.textContent =
      '.bank-send-panel{margin:.6rem 0;padding:.7rem .8rem;border:1px solid var(--line-strong,#999);border-radius:8px;background:var(--card-2,transparent);max-width:100%;box-sizing:border-box}' +
      '.bank-send-panel[hidden],.bank-send-status[hidden],.bank-send-file[hidden]{display:none}' +
      '.bank-send-panel label{display:block;font-weight:600;margin:0 0 .3rem}' +
      '.bank-send-panel input[type="text"]{display:block;width:100%;max-width:26rem;box-sizing:border-box;margin:0 0 .6rem;font:inherit}' +
      '.bank-send-row{display:flex;flex-wrap:wrap;gap:.5rem}' +
      '.bank-send-hint{margin:0 0 .6rem;font-size:.85rem;color:var(--muted,inherit);overflow-wrap:anywhere}' +
      '.bank-send-status{margin:.4rem 0 0;font-size:.9rem;overflow-wrap:anywhere}' +
      '.bank-send-status.error{color:var(--ink,inherit);font-weight:600;border-left:3px solid #b00020;padding-left:.5rem}' +
      '.bank-send-file{margin:.4rem 0 0}' +
      '@media print{.bank-send-btn,.bank-send-panel,.bank-send-status,.bank-send-file{display:none!important}}';
    (doc.head || doc.documentElement).appendChild(st);
  }

  /**
   * The whole of a sender's "Add to question bank": the button beside Print asks for a set name (a box under the
   * page's own controls, prefilled), then opens 030 with the sheet that is on screen when the teacher presses "Open".
   *   opts.button     the page's own button (its look is the page's; its class is copied to the buttons here)
   *   opts.entry      the Handoffs entry (default: the first of Handoffs.from(opts.from))
   *   opts.sheet()    { title, items: [{ prompt, answer, unit, tags? }] } for the sheet NOW, or throws an Error whose
   *                   message is the sentence to show (no sheet yet)
   *   opts.mount      the element the panel and status go right after (default: the button itself)
   *   opts.secondary  class of the Cancel button (default 'secondary')
   * Returns { open, close, status } for a test. Nothing is stored here; 030 stores, after the teacher presses Add.
   */
  function bankButton(opts) {
    var doc = opts.button.ownerDocument, btn = opts.button;
    var entry = opts.entry || from(opts.from)[0];
    bankStyle(doc);
    btn.classList.add('bank-send-btn');
    var uid = 'bankSend' + (bankButton.n = (bankButton.n || 0) + 1);
    function mk(tag, cls, txt) { var n = doc.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; return n; }
    var panel = mk('div', 'bank-send-panel'); panel.id = uid + 'Panel'; panel.hidden = true;
    panel.setAttribute('role', 'group'); panel.setAttribute('aria-labelledby', uid + 'Label');
    var label = mk('label', '', 'Name for the set in your question bank'); label.id = uid + 'Label'; label.setAttribute('for', uid + 'Name');
    var input = mk('input'); input.type = 'text'; input.id = uid + 'Name'; input.maxLength = 120; input.autocomplete = 'off';
    input.setAttribute('aria-describedby', uid + 'Hint');
    var hint = mk('p', 'bank-send-hint', 'Opens the Quiz / Review Game Board in a new tab with these problems and their answers. Nothing is added to your question bank until you press the button there.');
    hint.id = uid + 'Hint';
    var row = mk('div', 'bank-send-row');
    var go = mk('button', btn.className.replace(/\bbank-send-btn\b/, '').trim(), 'Open in the Review Game Board'); go.type = 'button';
    var cancel = mk('button', opts.secondary || 'secondary', 'Cancel'); cancel.type = 'button';
    row.appendChild(go); row.appendChild(cancel);
    panel.appendChild(label); panel.appendChild(input); panel.appendChild(hint); panel.appendChild(row);
    var status = mk('p', 'bank-send-status'); status.id = uid + 'Status'; status.setAttribute('role', 'status'); status.hidden = true;
    var fileBtn = mk('button', (opts.secondary || 'secondary') + ' bank-send-file', ''); fileBtn.type = 'button'; fileBtn.hidden = true;
    var mount = opts.mount || btn;
    mount.parentNode.insertBefore(status, mount.nextSibling);
    mount.parentNode.insertBefore(panel, status);
    mount.parentNode.insertBefore(fileBtn, status.nextSibling);
    btn.setAttribute('aria-controls', uid + 'Panel'); btn.setAttribute('aria-expanded', 'false');

    function say(text, bad) { status.textContent = text || ''; status.hidden = !text; status.classList.toggle('error', !!bad); }
    function clearFile() { fileBtn.hidden = true; fileBtn.onclick = null; }
    function close(refocus) {
      panel.hidden = true; btn.setAttribute('aria-expanded', 'false');
      clearInterval(timer);
      if (refocus) btn.focus();
    }
    /* The prefilled name follows the sheet that will be sent (a page can change its sheet while the box is open) until the
       teacher types a name of his own. */
    var edited = false, timer = 0;
    function follow() {
      if (edited || panel.hidden) return;
      try { var t = bankName(opts.sheet().title); if (input.value !== t) input.value = t; } catch (e) { /* no sheet: leave the name */ }
    }
    function open() {
      clearFile();
      var sheet;
      try { sheet = opts.sheet(); } catch (e) { close(false); say(e.message, true); return; }
      say('');
      edited = false;
      input.value = bankName(sheet.title);
      panel.hidden = false; btn.setAttribute('aria-expanded', 'true');
      clearInterval(timer); timer = setInterval(follow, 250);
      input.focus(); input.select();
    }
    function send() {
      var sheet;
      try { sheet = opts.sheet(); } catch (e) { say(e.message, true); return; }
      var name = (edited ? bankText(input.value, 120) : '') || bankName(sheet.title);
      var cut = sheet.items.filter(function (it) { return it && (String(it.prompt).length > 2000 || String(it.answer).length > 2000); }).length;
      var r = global.Handoffs.open(entry, { name: name, items: sheet.items });
      clearFile();
      if (r.ok) { say(r.message + (cut ? ' ' + cut + (cut === 1 ? ' problem was' : ' problems were') + ' longer than the 2,000 characters the bank keeps in a prompt or an answer, so the text was cut.' : '')); close(true); return; }
      say(r.message, true);
      if (r.file) {
        fileBtn.textContent = r.file.label || ('Save ' + r.file.name);
        fileBtn.hidden = false;
        fileBtn.onclick = function () {
          var blob = new Blob([r.file.text], { type: r.file.mime || 'text/plain' }), a = doc.createElement('a');
          a.href = URL.createObjectURL(blob); a.download = r.file.name;
          doc.body.appendChild(a); a.click(); a.remove();
          setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
          say(r.file.saved || ('Saved as ' + r.file.name + '.'));
        };
      }
    }
    btn.addEventListener('click', function () { if (panel.hidden) open(); else close(true); });
    go.addEventListener('click', send);
    cancel.addEventListener('click', function () { close(true); say(''); clearFile(); });
    input.addEventListener('input', function () { edited = true; });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); send(); }
      else if (e.key === 'Escape') { e.preventDefault(); close(true); }
    });
    panel.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); close(true); } });
    return { open: open, close: close, status: status, panel: panel, input: input, go: go, fileButton: fileBtn };
  }

  /** Every handoff whose sender is `slug`. */
  function from(slug) {
    return HANDOFFS.filter(function (h) { return h.from === slug; });
  }

  /** The registry row for an entry's receiver, or a thrown reason. */
  function receiver(entry) {
    if (!global.ToolRegistry) throw new Error('handoffs.js needs _shared/tool-registry.js loaded first');
    var t = global.ToolRegistry.bySlug(entry.to);
    if (!t) throw new Error('Handoffs: no tool with slug "' + entry.to + '"');
    if (!t.share || !t.share.param) throw new Error('Handoffs: ' + t.title + ' cannot receive a link — its registry row declares no share.param');
    return t;
  }

  /**
   * The link that opens `state`, transformed, in the entry's receiver.
   * { url, payload, target } — `target` is the registry row. Throws when the
   * receiver is unknown or cannot receive; a caller that wants a sentence
   * instead catches and reads e.message.
   */
  function url(entry, state, opts) {
    opts = opts || {};
    if (!global.StateLink) throw new Error('handoffs.js needs _shared/state-link.js loaded first');
    var target = receiver(entry);
    var payload = entry.transform ? entry.transform(state) : state;
    var here = opts.base || (global.location && global.location.href) || '';
    var base = new URL(global.ToolRegistry.href(target.slug), here).href;
    return {
      url: global.StateLink.buildShareUrl(target.share.param, payload, { base: base }),
      payload: payload,
      target: target
    };
  }

  /**
   * Opens the receiver in a new tab with `state` transformed. Returns
   * { ok, url, message } — ok false with the reason when the browser blocked
   * the tab or the handoff could not be built. Never throws.
   */
  function open(entry, state, opts) {
    var built;
    try { built = url(entry, state, opts); } catch (e) { return { ok: false, url: null, message: e.message }; }
    /* An entry may set `maxLink`, the longest URL it will open. A link is a
       request line, and a web server refuses one past a few thousand
       characters with an error page: a new tab showing that is worse than a
       sentence here. `tooLong(built)` words the refusal. */
    if (entry.maxLink && built.url.length > entry.maxLink) {
      /* An entry with `file(payload)` offers the same payload as a file
         instead: { name, mime, text, label, saved }, which the share sheet
         turns into a button (053 -> 030 is the one). */
      return { ok: false, url: null, tooLong: true,
        message: typeof entry.tooLong === 'function' ? entry.tooLong(built) : 'That is too much to send in one link. Nothing was sent.',
        file: typeof entry.file === 'function' ? entry.file(built.payload) : null };
    }
    /* Not the 'noopener' feature: by spec window.open() then returns null even
       when the tab opened, which read as a block (a false "blocked" note beside
       a tab that was open). Open plainly, so null means a real block, and cut
       the receiver's way back to this page by hand. */
    var w = global.open(built.url, '_blank');
    if (w) { try { w.opener = null; } catch (e) { /* cross-origin window: nothing to cut */ } }
    if (!w) return { ok: false, url: built.url, message: 'Your browser blocked the new tab. Allow pop-ups for this page and try again.' };
    return { ok: true, url: built.url, message: entry.sent || ('Sent to ' + built.target.title + ' in a new tab.') };
  }

  global.Handoffs = {
    all: HANDOFFS,
    from: from,
    url: url,
    open: open,
    bankButton: bankButton,
    bankName: bankName
  };
})(window);
