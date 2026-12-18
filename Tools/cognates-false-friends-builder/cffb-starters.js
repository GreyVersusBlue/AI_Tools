/* Cognates & False Friends Reference List Builder (052): the starter lists (WG16).

   Moved out of the page's inline TEMPLATES and grown from five or six examples a language to
   50 true cognates, 20 false friends and 10 partial cognates each, for grades 6-8. The
   examples the page shipped before come first in each list, in their old order.

     cognates      [word, English]
     falseFriends  [word, the English word it looks like, 'Actually means "..." (...)']
     partials      [word, the English meaning it shares, 'Also means "..."']

   A false friend's note starts with the meaning in quotes, which is what
   CffbWorksheets.meaningOf() reads. A partial cognate shares one meaning with the English
   word and has another it does not share; its note names the one it does not share.
   Model-drafted with a second-model check (decision A3); no language teacher has read them.
   Data only: no storage, no DOM. */
(function (global) {
  'use strict';

  var STARTERS = {
    spanish: {
      lang: 'Spanish',
      cognates: [
        ['actor', 'actor'], ['hospital', 'hospital'], ['animal', 'animal'], ['color', 'color'], ['familia', 'family'], ['música', 'music'],
        ['doctor', 'doctor'], ['hotel', 'hotel'], ['chocolate', 'chocolate'], ['idea', 'idea'], ['error', 'error'],
        ['problema', 'problem'], ['sistema', 'system'], ['planeta', 'planet'], ['mapa', 'map'], ['teléfono', 'telephone'],
        ['computadora', 'computer'], ['televisión', 'television'], ['tomate', 'tomato'], ['fruta', 'fruit'], ['limón', 'lemon'],
        ['elefante', 'elephant'], ['león', 'lion'], ['océano', 'ocean'], ['montaña', 'mountain'], ['ciencia', 'science'],
        ['matemáticas', 'mathematics'], ['geografía', 'geography'], ['biología', 'biology'], ['arte', 'art'],
        ['educación', 'education'], ['estudiante', 'student'], ['universidad', 'university'], ['importante', 'important'],
        ['diferente', 'different'], ['posible', 'possible'], ['interesante', 'interesting'], ['inteligente', 'intelligent'],
        ['famoso', 'famous'], ['delicioso', 'delicious'], ['popular', 'popular'], ['nación', 'nation'],
        ['presidente', 'president'], ['restaurante', 'restaurant'], ['museo', 'museum'], ['aeropuerto', 'airport'],
        ['información', 'information'], ['practicar', 'to practice'], ['visitar', 'to visit'], ['preparar', 'to prepare']
      ],
      falseFriends: [
        ['embarazada', 'embarrassed', 'Actually means "pregnant."'],
        ['librería', 'library', 'Actually means "bookstore" (library is "biblioteca").'],
        ['éxito', 'exit', 'Actually means "success" (exit is "salida").'],
        ['sopa', 'soap', 'Actually means "soup" (soap is "jabón").'],
        ['realizar', 'realize', 'Actually means "to carry out/accomplish" (to realize is "darse cuenta").'],
        ['carpeta', 'carpet', 'Actually means "folder" (carpet is "alfombra").'],
        ['asistir', 'assist', 'Actually means "to attend" (to assist is "ayudar").'],
        ['actual', 'actual', 'Actually means "current/present-day" (actual is "real" or "verdadero").'],
        ['recordar', 'record', 'Actually means "to remember" (to record is "grabar").'],
        ['pariente', 'parent', 'Actually means "relative" (parent is "padre" or "madre").'],
        ['lectura', 'lecture', 'Actually means "reading" (lecture is "conferencia").'],
        ['ropa', 'rope', 'Actually means "clothes" (rope is "cuerda").'],
        ['red', 'red', 'Actually means "net/network" (red the color is "rojo").'],
        ['largo', 'large', 'Actually means "long" (large is "grande").'],
        ['codo', 'code', 'Actually means "elbow" (code is "código").'],
        ['fábrica', 'fabric', 'Actually means "factory" (fabric is "tela").'],
        ['vaso', 'vase', 'Actually means "drinking glass" (vase is "florero" or "jarrón").'],
        ['introducir', 'introduce', 'Actually means "to insert/put in" (to introduce a person is "presentar").'],
        ['once', 'once', 'Actually means "eleven" (once is "una vez").'],
        ['pie', 'pie', 'Actually means "foot" (pie the food is "pastel" or "tarta").']
      ],
      partials: [
        ['carrera', 'career', 'Also means "race" (a running race) and "college major."'],
        ['papel', 'paper', 'Also means "role" (a part in a play or film).'],
        ['nota', 'note', 'Also means "grade" (the mark on a test).'],
        ['historia', 'history', 'Also means "story."'],
        ['banco', 'bank', 'Also means "bench" (a seat in a park).'],
        ['estación', 'station', 'Also means "season" (winter, spring, summer, fall).'],
        ['planta', 'plant', 'Also means "floor" (a level of a building).'],
        ['real', 'real', 'Also means "royal" (of a king or queen).'],
        ['argumento', 'argument', 'Also means "plot" (of a story); a quarrel is usually "discusión."'],
        ['clase', 'class', 'Also means "kind/type" (¿qué clase de música? = what kind of music?).']
      ]
    },
    french: {
      lang: 'French',
      cognates: [
        ['animal', 'animal'], ['important', 'important'], ['nation', 'nation'], ['musique', 'music'], ['télévision', 'television'],
        ['hôpital', 'hospital'], ['hôtel', 'hotel'], ['restaurant', 'restaurant'], ['chocolat', 'chocolate'], ['table', 'table'],
        ['piano', 'piano'], ['radio', 'radio'], ['téléphone', 'telephone'], ['question', 'question'], ['problème', 'problem'],
        ['système', 'system'], ['planète', 'planet'], ['océan', 'ocean'], ['montagne', 'mountain'], ['lion', 'lion'],
        ['tigre', 'tiger'], ['éléphant', 'elephant'], ['banane', 'banana'], ['tomate', 'tomato'], ['fruit', 'fruit'],
        ['salade', 'salad'], ['famille', 'family'], ['science', 'science'], ['mathématiques', 'mathematics'],
        ['géographie', 'geography'], ['biologie', 'biology'], ['art', 'art'], ['université', 'university'],
        ['étudiant', 'student'], ['différent', 'different'], ['possible', 'possible'], ['intéressant', 'interesting'],
        ['intelligent', 'intelligent'], ['délicieux', 'delicious'], ['difficile', 'difficult'], ['président', 'president'],
        ['gouvernement', 'government'], ['parc', 'park'], ['musée', 'museum'], ['aéroport', 'airport'],
        ['information', 'information'], ['visiter', 'to visit'], ['préparer', 'to prepare'], ['danser', 'to dance'],
        ['couleur', 'color']
      ],
      falseFriends: [
        ['attendre', 'attend', 'Actually means "to wait for" (to attend is "assister à").'],
        ['librairie', 'library', 'Actually means "bookstore" (library is "bibliothèque").'],
        ['pain', 'pain', 'Actually means "bread" (pain is "douleur").'],
        ['coin', 'coin', 'Actually means "corner" (coin is "pièce de monnaie").'],
        ['sensible', 'sensible', 'Actually means "sensitive" (sensible is "raisonnable").'],
        ['actuellement', 'actually', 'Actually means "currently/at the moment" (actually is "en fait").'],
        ['blesser', 'bless', 'Actually means "to injure/hurt" (to bless is "bénir").'],
        ['location', 'location', 'Actually means "rental" (location is "emplacement").'],
        ['monnaie', 'money', 'Actually means "change (coins)/currency" (money is "argent").'],
        ['rester', 'rest', 'Actually means "to stay" (to rest is "se reposer").'],
        ['journée', 'journey', 'Actually means "day" (a journey is "un voyage").'],
        ['lecture', 'lecture', 'Actually means "reading" (a lecture is "une conférence").'],
        ['crayon', 'crayon', 'Actually means "pencil" (a crayon is "un crayon de cire").'],
        ['raisin', 'raisin', 'Actually means "grape" (a raisin is "un raisin sec").'],
        ['chair', 'chair', 'Actually means "flesh" (a chair is "une chaise").'],
        ['déception', 'deception', 'Actually means "disappointment" (deception is "tromperie").'],
        ['rentrer', 'rent', 'Actually means "to go back/come home" (to rent is "louer").'],
        ['éventuellement', 'eventually', 'Actually means "possibly" (eventually is "finalement").'],
        ['car', 'car', 'Actually means "because" (formal) or "coach/bus" (a car is "une voiture").'],
        ['course', 'course', 'Actually means "race" or "errand" (a school course is "un cours").']
      ],
      partials: [
        ['histoire', 'history', 'Also means "story."'],
        ['note', 'note', 'Also means "grade" (on a test) and "bill" (at a hotel).'],
        ['professeur', 'professor', 'Also means any "teacher," not only a university one.'],
        ['parents', 'parents', 'Also means "relatives."'],
        ['place', 'place', 'Also means "seat" and "square" (a town square).'],
        ['carte', 'card', 'Also means "map" and "menu."'],
        ['pièce', 'piece', 'Also means "room" (in a house), "coin" and "play" (in a theater).'],
        ['assister', 'assist', 'Usually means "to attend" (assister à un cours = to attend a class).'],
        ['tour', 'tour', 'Also means "tower" (la tour) and "turn" (c\'est ton tour = it\'s your turn).'],
        ['marcher', 'to march', 'Also means "to walk" and "to work" (when a machine works).']
      ]
    },
    german: {
      lang: 'German',
      cognates: [
        ['Hotel', 'hotel'], ['Radio', 'radio'], ['Musik', 'music'], ['Familie', 'family'], ['Kaffee', 'coffee'], ['Universität', 'university'],
        ['Haus', 'house'], ['Hand', 'hand'], ['Finger', 'finger'], ['Arm', 'arm'], ['Fuß', 'foot'], ['Nase', 'nose'],
        ['Haar', 'hair'], ['Buch', 'book'], ['Schule', 'school'], ['Garten', 'garden'], ['Wasser', 'water'], ['Milch', 'milk'],
        ['Brot', 'bread'], ['Butter', 'butter'], ['Apfel', 'apple'], ['Banane', 'banana'], ['Tomate', 'tomato'],
        ['Fisch', 'fish'], ['Katze', 'cat'], ['Elefant', 'elephant'], ['Bär', 'bear'], ['Sonne', 'sun'], ['Mond', 'moon'],
        ['Winter', 'winter'], ['Sommer', 'summer'], ['Name', 'name'], ['Nummer', 'number'], ['Mutter', 'mother'],
        ['Vater', 'father'], ['Bruder', 'brother'], ['Schwester', 'sister'], ['Freund', 'friend'], ['Telefon', 'telephone'],
        ['Problem', 'problem'], ['Idee', 'idea'], ['Mathematik', 'mathematics'], ['singen', 'to sing'], ['trinken', 'to drink'],
        ['schwimmen', 'to swim'], ['finden', 'to find'], ['neu', 'new'], ['warm', 'warm'], ['kalt', 'cold'], ['jung', 'young']
      ],
      falseFriends: [
        ['bekommen', 'become', 'Actually means "to get/receive" (to become is "werden").'],
        ['Gift', 'gift', 'Actually means "poison" (gift is "Geschenk").'],
        ['Rat', 'rat', 'Actually means "advice" (rat the animal is "Ratte").'],
        ['also', 'also', 'Actually means "so/therefore" (also is "auch").'],
        ['aktuell', 'actual', 'Actually means "current/up-to-date" (actual is "tatsächlich").'],
        ['Handy', 'handy', 'Actually means "cell phone" (handy is "praktisch").'],
        ['Chef', 'chef', 'Actually means "boss" (a chef is "Koch" or "Küchenchef").'],
        ['Kind', 'kind', 'Actually means "child" (kind is "nett" or "freundlich").'],
        ['Bad', 'bad', 'Actually means "bath/bathroom" (bad is "schlecht").'],
        ['fast', 'fast', 'Actually means "almost" (fast is "schnell").'],
        ['bald', 'bald', 'Actually means "soon" (bald is "kahl" or "glatzköpfig").'],
        ['Brief', 'brief', 'Actually means "letter" (brief is "kurz").'],
        ['Art', 'art', 'Actually means "kind/type" (art is "Kunst").'],
        ['spenden', 'spend', 'Actually means "to donate" (to spend money is "ausgeben").'],
        ['Fabrik', 'fabric', 'Actually means "factory" (fabric is "Stoff").'],
        ['Hut', 'hut', 'Actually means "hat" (a hut is "Hütte").'],
        ['Wand', 'wand', 'Actually means "wall" (a magic wand is "Zauberstab").'],
        ['sensibel', 'sensible', 'Actually means "sensitive" (sensible is "vernünftig").'],
        ['Rock', 'rock', 'Actually means "skirt" (a rock is "Stein" or "Felsen").'],
        ['Tablett', 'tablet', 'Actually means "tray" (a tablet computer is "Tablet").']
      ],
      partials: [
        ['Bank', 'bank', 'Also means "bench."'],
        ['Note', 'note', 'Also means "grade" (the mark on a test).'],
        ['Karte', 'card', 'Also means "map," "ticket" and "menu."'],
        ['Glas', 'glass', 'Also means "jar" (ein Glas Marmelade = a jar of jam).'],
        ['Platz', 'place', 'Also means "seat," "square" (in a town) and "room/space."'],
        ['Kapelle', 'chapel', 'Also means "band" (a group of musicians).'],
        ['Programm', 'program', 'Also means "channel" (on TV).'],
        ['Kurs', 'course', 'Also means "exchange rate" (for money).'],
        ['Figur', 'figure', 'Also means "piece" (in chess) and "character" (in a story).'],
        ['Gast', 'guest', 'Also means "customer" (in a restaurant or café).']
      ]
    },
    italian: {
      lang: 'Italian',
      cognates: [
        ['animale', 'animal'], ['importante', 'important'], ['musica', 'music'], ['nazione', 'nation'], ['televisione', 'television'],
        ['ospedale', 'hospital'], ['ristorante', 'restaurant'], ['cioccolato', 'chocolate'], ['telefono', 'telephone'],
        ['radio', 'radio'], ['problema', 'problem'], ['sistema', 'system'], ['pianeta', 'planet'], ['oceano', 'ocean'],
        ['montagna', 'mountain'], ['leone', 'lion'], ['tigre', 'tiger'], ['elefante', 'elephant'], ['banana', 'banana'],
        ['limone', 'lemon'], ['frutta', 'fruit'], ['insalata', 'salad'], ['famiglia', 'family'], ['scienza', 'science'],
        ['matematica', 'mathematics'], ['geografia', 'geography'], ['biologia', 'biology'], ['arte', 'art'],
        ['università', 'university'], ['studente', 'student'], ['differente', 'different'], ['possibile', 'possible'],
        ['interessante', 'interesting'], ['intelligente', 'intelligent'], ['famoso', 'famous'], ['delizioso', 'delicious'],
        ['rapido', 'rapid'], ['difficile', 'difficult'], ['presidente', 'president'], ['governo', 'government'],
        ['parco', 'park'], ['museo', 'museum'], ['aeroporto', 'airport'], ['numero', 'number'], ['minuto', 'minute'],
        ['informazione', 'information'], ['colore', 'color'], ['visitare', 'to visit'], ['preparare', 'to prepare'],
        ['studiare', 'to study']
      ],
      falseFriends: [
        ['parenti', 'parents', 'Actually means "relatives" (parents is "genitori").'],
        ['libreria', 'library', 'Actually means "bookstore" (library is "biblioteca").'],
        ['camera', 'camera', 'Actually means "room" (camera the device is "macchina fotografica").'],
        ['fattoria', 'factory', 'Actually means "farm" (factory is "fabbrica").'],
        ['magazzino', 'magazine', 'Actually means "warehouse/store" (magazine is "rivista").'],
        ['annoiare', 'annoy', 'Actually means "to bore" (to annoy is "infastidire").'],
        ['attualmente', 'actually', 'Actually means "currently" (actually is "in realtà").'],
        ['caldo', 'cold', 'Actually means "hot" (cold is "freddo").'],
        ['morbido', 'morbid', 'Actually means "soft" (morbid is "morboso").'],
        ['educato', 'educated', 'Actually means "polite/well-mannered" (educated is "istruito").'],
        ['confetti', 'confetti', 'Actually means "sugared almonds" (confetti is "coriandoli").'],
        ['pretendere', 'pretend', 'Actually means "to demand/expect" (to pretend is "fingere").'],
        ['argomento', 'argument', 'Actually means "topic/subject" (an argument is "discussione" or "litigio").'],
        ['lettura', 'lecture', 'Actually means "reading" (a lecture is "lezione" or "conferenza").'],
        ['sensibile', 'sensible', 'Actually means "sensitive" (sensible is "ragionevole").'],
        ['eventualmente', 'eventually', 'Actually means "possibly/if necessary" (eventually is "alla fine").'],
        ['fame', 'fame', 'Actually means "hunger" (fame is "fama").'],
        ['estate', 'estate', 'Actually means "summer" (an estate is "tenuta").'],
        ['romanzo', 'romance', 'Actually means "novel" (a romance is "storia d\'amore").'],
        ['stampa', 'stamp', 'Actually means "press/printing" (a postage stamp is "francobollo").']
      ],
      partials: [
        ['storia', 'history', 'Also means "story."'],
        ['professore', 'professor', 'Also means a middle or high school "teacher," not only a university one.'],
        ['carta', 'card', 'Also means "paper" and "map" (carta geografica).'],
        ['pianta', 'plant', 'Also means "map" or "floor plan" (of a city or building).'],
        ['grado', 'grade', 'Also means "degree" (of temperature); a mark on a test is "voto."'],
        ['programma', 'program', 'Also means "syllabus" (what a class will cover).'],
        ['corso', 'course', 'Also means "main street/avenue" (in a town).'],
        ['pasta', 'pasta', 'Also means "dough" and "pastry" (a small cake).'],
        ['conto', 'count', 'Also means "bill" (in a restaurant) and "account" (at a bank).'],
        ['tavola', 'table', 'Also means "board/plank" and "full-page illustration" (in a book).']
      ]
    },
    portuguese: {
      lang: 'Portuguese',
      cognates: [
        ['animal', 'animal'], ['importante', 'important'], ['música', 'music'], ['nação', 'nation'], ['televisão', 'television'],
        ['hospital', 'hospital'], ['hotel', 'hotel'], ['restaurante', 'restaurant'], ['chocolate', 'chocolate'],
        ['telefone', 'telephone'], ['computador', 'computer'], ['problema', 'problem'], ['sistema', 'system'],
        ['planeta', 'planet'], ['oceano', 'ocean'], ['montanha', 'mountain'], ['leão', 'lion'], ['tigre', 'tiger'],
        ['elefante', 'elephant'], ['banana', 'banana'], ['tomate', 'tomato'], ['limão', 'lemon'], ['fruta', 'fruit'],
        ['salada', 'salad'], ['família', 'family'], ['ciência', 'science'], ['matemática', 'mathematics'],
        ['geografia', 'geography'], ['biologia', 'biology'], ['arte', 'art'], ['universidade', 'university'],
        ['estudante', 'student'], ['diferente', 'different'], ['possível', 'possible'], ['interessante', 'interesting'],
        ['inteligente', 'intelligent'], ['famoso', 'famous'], ['delicioso', 'delicious'], ['rápido', 'rapid'],
        ['difícil', 'difficult'], ['presidente', 'president'], ['governo', 'government'], ['parque', 'park'],
        ['museu', 'museum'], ['aeroporto', 'airport'], ['número', 'number'], ['informação', 'information'],
        ['visitar', 'to visit'], ['preparar', 'to prepare'], ['praticar', 'to practice']
      ],
      falseFriends: [
        ['pretender', 'pretend', 'Actually means "to intend" (to pretend is "fingir").'],
        ['livraria', 'library', 'Actually means "bookstore" (library is "biblioteca").'],
        ['puxar', 'push', 'Actually means "to pull" (to push is "empurrar").'],
        ['esquisito', 'exquisite', 'Actually means "weird/strange" (exquisite is "requintado").'],
        ['novela', 'novel', 'Actually means "soap opera" (novel is "romance").'],
        ['parentes', 'parents', 'Actually means "relatives" (parents is "pais").'],
        ['assistir', 'assist', 'Actually means "to watch" (TV, a game) or "to attend" (to assist is "ajudar").'],
        ['balcão', 'balcony', 'Actually means "counter" (in a shop or café) (a balcony is "varanda" or "sacada").'],
        ['data', 'data', 'Actually means "date" (on a calendar) (data is "dados").'],
        ['lanche', 'lunch', 'Actually means "snack" (lunch is "almoço").'],
        ['costume', 'costume', 'Actually means "habit/custom" (a costume is "fantasia").'],
        ['fábrica', 'fabric', 'Actually means "factory" (fabric is "tecido").'],
        ['legenda', 'legend', 'Actually means "subtitle/caption" (a legend is "lenda").'],
        ['pasta', 'pasta', 'Actually means "folder" or "paste" (pasta to eat is "macarrão" or "massa").'],
        ['recordar', 'record', 'Actually means "to remember" (to record is "gravar").'],
        ['realizar', 'realize', 'Actually means "to carry out/accomplish" (to realize is "perceber").'],
        ['atualmente', 'actually', 'Actually means "currently" (actually is "na verdade").'],
        ['prejuízo', 'prejudice', 'Actually means "loss/damage" (prejudice is "preconceito").'],
        ['largo', 'large', 'Actually means "wide" (large is "grande").'],
        ['sensível', 'sensible', 'Actually means "sensitive" (sensible is "sensato").']
      ],
      partials: [
        ['história', 'history', 'Also means "story."'],
        ['nota', 'note', 'Also means "grade" (on a test) and "bill" (paper money).'],
        ['papel', 'paper', 'Also means "role" (a part in a play or film).'],
        ['banco', 'bank', 'Also means "bench."'],
        ['estação', 'station', 'Also means "season" (winter, spring, summer, fall).'],
        ['planta', 'plant', 'Also means "floor plan" (of a building).'],
        ['professor', 'professor', 'Also means any "teacher," not only a university one.'],
        ['real', 'real', 'Also means "royal" and is the name of Brazil\'s money.'],
        ['corrente', 'current', 'Also means "chain."'],
        ['carta', 'card', 'Also means "letter" (one you mail).']
      ]
    },
    blank: { lang: '', cognates: [['', '']], falseFriends: [['', '', '']], partials: [] }
  };

  global.CffbStarters = {
    KEYS: ['spanish', 'french', 'german', 'italian', 'portuguese', 'blank'],
    get: function (key) { return STARTERS[key] || null; },
    all: function () { return STARTERS; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
