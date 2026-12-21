/* Classroom Label Maker: starter word packs. Publishes window.ClmPacks.

   ClmPacks.classroom['es-ES'] is a list of [target word, English] pairs: the same 30 classroom
   objects, in the same order, for each of the ten languages the tool offers. The page's
   "Classroom objects" button puts them in the word box, one "target: English" line each.

   How each script is written (a label for a real object, not a dictionary entry):
     es-ES, fr-FR, de-DE, it-IT, pt-BR  the noun with its article; German nouns capitalised.
     zh-CN  simplified Chinese characters, then the pinyin with tone marks in parentheses.
     ja-JP  the word a classroom label uses (kanji where that is normal), then its hiragana
            reading in parentheses. A word written wholly in kana has no parentheses: it is
            its own reading.
     ko-KR  Hangul only.
     ar-SA  Modern Standard Arabic without short-vowel marks; the page sets dir="rtl".
     ru-RU  Cyrillic without stress marks.

   Model-drafted, second-model checked. No native speaker has read these words. */
(function (root) {
  'use strict';

  var ENGLISH = [
    'the desk', 'the chair', 'the table', 'the whiteboard', 'the door',
    'the window', 'the book', 'the notebook', 'the pencil', 'the pen',
    'the eraser', 'the ruler', 'the scissors', 'the glue', 'the backpack',
    'the clock', 'the computer', 'the projector', 'the trash can', 'the bookshelf',
    'the map', 'the paper', 'the marker', 'the light', 'the wall',
    'the floor', 'the flag', 'the calculator', 'the pencil sharpener', 'the stapler'
  ];

  var TARGET = {
    'es-ES': [
      'el pupitre', 'la silla', 'la mesa', 'la pizarra', 'la puerta',
      'la ventana', 'el libro', 'el cuaderno', 'el lápiz', 'el bolígrafo',
      'la goma de borrar', 'la regla', 'las tijeras', 'el pegamento', 'la mochila',
      'el reloj', 'la computadora', 'el proyector', 'el basurero', 'el estante',
      'el mapa', 'el papel', 'el marcador', 'la luz', 'la pared',
      'el piso', 'la bandera', 'la calculadora', 'el sacapuntas', 'la engrapadora'
    ],
    'fr-FR': [
      'le pupitre', 'la chaise', 'la table', 'le tableau blanc', 'la porte',
      'la fenêtre', 'le livre', 'le cahier', 'le crayon', 'le stylo',
      'la gomme', 'la règle', 'les ciseaux', 'la colle', 'le sac à dos',
      'l’horloge', 'l’ordinateur', 'le projecteur', 'la poubelle', 'l’étagère',
      'la carte', 'le papier', 'le feutre', 'la lumière', 'le mur',
      'le sol', 'le drapeau', 'la calculatrice', 'le taille-crayon', 'l’agrafeuse'
    ],
    'de-DE': [
      'der Schultisch', 'der Stuhl', 'der Tisch', 'das Whiteboard', 'die Tür',
      'das Fenster', 'das Buch', 'das Heft', 'der Bleistift', 'der Kugelschreiber',
      'der Radiergummi', 'das Lineal', 'die Schere', 'der Kleber', 'der Rucksack',
      'die Uhr', 'der Computer', 'der Beamer', 'der Mülleimer', 'das Bücherregal',
      'die Landkarte', 'das Papier', 'der Filzstift', 'das Licht', 'die Wand',
      'der Boden', 'die Flagge', 'der Taschenrechner', 'der Spitzer', 'der Tacker'
    ],
    'it-IT': [
      'il banco', 'la sedia', 'il tavolo', 'la lavagna', 'la porta',
      'la finestra', 'il libro', 'il quaderno', 'la matita', 'la penna',
      'la gomma', 'il righello', 'le forbici', 'la colla', 'lo zaino',
      'l’orologio', 'il computer', 'il proiettore', 'il cestino', 'la libreria',
      'la cartina', 'il foglio', 'il pennarello', 'la luce', 'la parete',
      'il pavimento', 'la bandiera', 'la calcolatrice', 'il temperamatite', 'la cucitrice'
    ],
    'pt-BR': [
      'a carteira', 'a cadeira', 'a mesa', 'a lousa', 'a porta',
      'a janela', 'o livro', 'o caderno', 'o lápis', 'a caneta',
      'a borracha', 'a régua', 'a tesoura', 'a cola', 'a mochila',
      'o relógio', 'o computador', 'o projetor', 'a lixeira', 'a estante',
      'o mapa', 'o papel', 'o marcador', 'a luz', 'a parede',
      'o chão', 'a bandeira', 'a calculadora', 'o apontador', 'o grampeador'
    ],
    'zh-CN': [
      '课桌 (kèzhuō)', '椅子 (yǐzi)', '桌子 (zhuōzi)', '白板 (báibǎn)', '门 (mén)',
      '窗户 (chuānghu)', '书 (shū)', '笔记本 (bǐjìběn)', '铅笔 (qiānbǐ)', '圆珠笔 (yuánzhūbǐ)',
      '橡皮 (xiàngpí)', '尺子 (chǐzi)', '剪刀 (jiǎndāo)', '胶水 (jiāoshuǐ)', '书包 (shūbāo)',
      '时钟 (shízhōng)', '电脑 (diànnǎo)', '投影仪 (tóuyǐngyí)', '垃圾桶 (lājītǒng)', '书架 (shūjià)',
      '地图 (dìtú)', '纸 (zhǐ)', '马克笔 (mǎkèbǐ)', '灯 (dēng)', '墙 (qiáng)',
      '地板 (dìbǎn)', '旗子 (qízi)', '计算器 (jìsuànqì)', '卷笔刀 (juǎnbǐdāo)', '订书机 (dìngshūjī)'
    ],
    'ja-JP': [
      '机 (つくえ)', '椅子 (いす)', 'テーブル', 'ホワイトボード', 'ドア',
      '窓 (まど)', '本 (ほん)', 'ノート', '鉛筆 (えんぴつ)', 'ペン',
      '消しゴム (けしごむ)', '定規 (じょうぎ)', 'はさみ', 'のり', 'リュックサック',
      '時計 (とけい)', 'パソコン', 'プロジェクター', 'ごみ箱 (ごみばこ)', '本棚 (ほんだな)',
      '地図 (ちず)', '紙 (かみ)', 'マーカー', '電気 (でんき)', '壁 (かべ)',
      '床 (ゆか)', '旗 (はた)', '電卓 (でんたく)', '鉛筆削り (えんぴつけずり)', 'ホッチキス'
    ],
    'ko-KR': [
      '책상', '의자', '탁자', '화이트보드', '문',
      '창문', '책', '공책', '연필', '볼펜',
      '지우개', '자', '가위', '풀', '책가방',
      '시계', '컴퓨터', '프로젝터', '쓰레기통', '책장',
      '지도', '종이', '마커', '전등', '벽',
      '바닥', '깃발', '계산기', '연필깎이', '스테이플러'
    ],
    'ar-SA': [
      'مكتب', 'كرسي', 'طاولة', 'سبورة', 'باب',
      'نافذة', 'كتاب', 'دفتر', 'قلم رصاص', 'قلم حبر',
      'ممحاة', 'مسطرة', 'مقص', 'غراء', 'حقيبة ظهر',
      'ساعة', 'حاسوب', 'جهاز عرض', 'سلة المهملات', 'رف الكتب',
      'خريطة', 'ورق', 'قلم تحديد', 'مصباح', 'جدار',
      'أرضية', 'علم', 'آلة حاسبة', 'مبراة', 'دباسة'
    ],
    'ru-RU': [
      'парта', 'стул', 'стол', 'доска', 'дверь',
      'окно', 'книга', 'тетрадь', 'карандаш', 'ручка',
      'ластик', 'линейка', 'ножницы', 'клей', 'рюкзак',
      'часы', 'компьютер', 'проектор', 'мусорное ведро', 'книжная полка',
      'карта', 'бумага', 'маркер', 'лампа', 'стена',
      'пол', 'флаг', 'калькулятор', 'точилка', 'степлер'
    ]
  };

  var classroom = {};
  Object.keys(TARGET).forEach(function (lang) {
    classroom[lang] = TARGET[lang].map(function (t, i) { return [t, ENGLISH[i]]; });
  });

  var packs = { classroom: classroom };

  /** The word box text for a pack in a language: one "target: English" line each, or '' for an
      unknown pack or language. */
  packs.text = function (pack, lang) {
    var rows = packs[pack] && packs[pack][lang];
    if (!Array.isArray(rows)) return '';
    return rows.map(function (r) { return r[0] + ': ' + r[1]; }).join('\n');
  };

  root.ClmPacks = packs;
})(typeof window !== 'undefined' ? window : globalThis);
