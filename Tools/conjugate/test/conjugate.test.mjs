// conjugate.test.mjs — pure-logic tests for _shared/conjugate.js and its two packs
// (Path 19 P3, increments 1 and 3: Spanish, French, German, Italian, Latin).
//
//   node Tools/conjugate/test/conjugate.test.mjs      (or: npm run test:conjugate)
//
// The engine and the packs are classic scripts that publish window.Conjugate, so they run
// here in a vm context with no document, the way export.test.mjs loads export.js.
//
// WHAT THIS DOES NOT PROVE. Every expected form below was typed in by the session that wrote
// the packs, from its own knowledge of the two languages; a second derivation (case 15) holds
// them against each other, and the 079 parity case holds the engine to forms a page already
// ships, but NO LANGUAGE TEACHER HAS READ ANY OF IT. Devon has arranged a proofreader (2026-10-21);
// until that person has read the check sheet, no table is called reviewed, and the suite pins
// that every result says "unreviewed".
//
// 079 parity holds the engine to _079-templates-frozen.json (the starters 079 printed before it computed them)
// and _079-irregulars-frozen.json (the 41 call-out tables irregulars.js held as literals before it computed them); a change to
// either that the engine does not agree with fails here, which is what it is for.
//
// Broken copies at the end: the suite is run against copies of the source with one thing
// broken on purpose, and must fail on each; a copy the break did not change fails too.

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import * as corpus from '../print-corpus.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const site = path.join(here, '..', '..', '..');
const read = (f) => fs.readFileSync(path.join(site, f), 'utf8');
const FILES = ['_shared/conjugate.js', '_shared/conjugate-es.js', '_shared/conjugate-de.js', '_shared/conjugate-it.js', '_shared/conjugate-la.js', '_shared/conjugate-fr.js'];

function load(patch) {
  const ctx = { window: {} };
  vm.createContext(ctx);
  for (const f of FILES) {
    let src = read(f);
    if (patch && patch.file === f) {
      const next = src.split(patch.from).join(patch.to);
      if (next === src) throw new Error('broken copy changed nothing: ' + patch.from);
      src = next;
    }
    vm.runInContext(src, ctx, { filename: f });
  }
  return ctx.window;
}

const w = (s) => (s.includes(' | ') ? s.split(' | ') : s.split(' '));

// a form is lowercase NFC; the German formal pronoun after an imperative (machen Sie) is the one capital
const lowerOk = (f) => { const g = f.replace(/\bSie\b/g, 'sie'); return g === g.toLowerCase() && f === f.normalize('NFC'); };

function suite(win) {
  const C = win.Conjugate;
  const fails = [];
  const ok = (cond, msg) => { if (!cond) fails.push(msg); };
  const eq = (got, want, msg) => ok(JSON.stringify(got) === JSON.stringify(want), `${msg}: got ${JSON.stringify(got)}, wanted ${JSON.stringify(want)}`);
  const forms = (lang, verb, tense, opts) => C.conjugate(lang, verb, tense, opts).forms;
  const cells = (lang, verb, tense, spec) => eq(forms(lang, verb, tense), w(spec), `${lang} ${verb} ${tense}`);

  // (2) regular paradigms, every declared tense
  const REG = {
    es: {
      hablar: { present: 'hablo hablas habla hablamos habláis hablan', preterite: 'hablé hablaste habló hablamos hablasteis hablaron', imperfect: 'hablaba hablabas hablaba hablábamos hablabais hablaban', future: 'hablaré hablarás hablará hablaremos hablaréis hablarán', conditional: 'hablaría hablarías hablaría hablaríamos hablaríais hablarían', subjunctive: 'hable hables hable hablemos habléis hablen' },
      comer: { present: 'como comes come comemos coméis comen', preterite: 'comí comiste comió comimos comisteis comieron', imperfect: 'comía comías comía comíamos comíais comían', future: 'comeré comerás comerá comeremos comeréis comerán', conditional: 'comería comerías comería comeríamos comeríais comerían', subjunctive: 'coma comas coma comamos comáis coman' },
      vivir: { present: 'vivo vives vive vivimos vivís viven', preterite: 'viví viviste vivió vivimos vivisteis vivieron', imperfect: 'vivía vivías vivía vivíamos vivíais vivían', future: 'viviré vivirás vivirá viviremos viviréis vivirán', conditional: 'viviría vivirías viviría viviríamos viviríais vivirían', subjunctive: 'viva vivas viva vivamos viváis vivan' }
    },
    fr: {
      parler: { present: 'parle parles parle parlons parlez parlent', 'passe-compose': 'ai parlé | as parlé | a parlé | avons parlé | avez parlé | ont parlé', imperfect: 'parlais parlais parlait parlions parliez parlaient', future: 'parlerai parleras parlera parlerons parlerez parleront', conditional: 'parlerais parlerais parlerait parlerions parleriez parleraient', subjunctive: 'parle parles parle parlions parliez parlent' },
      finir: { present: 'finis finis finit finissons finissez finissent', 'passe-compose': 'ai fini | as fini | a fini | avons fini | avez fini | ont fini', imperfect: 'finissais finissais finissait finissions finissiez finissaient', future: 'finirai finiras finira finirons finirez finiront', conditional: 'finirais finirais finirait finirions finiriez finiraient', subjunctive: 'finisse finisses finisse finissions finissiez finissent' },
      vendre: { present: 'vends vends vend vendons vendez vendent', 'passe-compose': 'ai vendu | as vendu | a vendu | avons vendu | avez vendu | ont vendu', imperfect: 'vendais vendais vendait vendions vendiez vendaient', future: 'vendrai vendras vendra vendrons vendrez vendront', conditional: 'vendrais vendrais vendrait vendrions vendriez vendraient', subjunctive: 'vende vendes vende vendions vendiez vendent' }
    }
  };
  for (const lang of Object.keys(REG)) for (const verb of Object.keys(REG[lang])) for (const t of Object.keys(REG[lang][verb])) cells(lang, verb, t, REG[lang][verb][t]);

  // (3) stem changes, (4) spelling, (5) irregulars: [lang, verb, tense, forms]
  const NAMED = [
    ['es', 'pensar', 'present', 'pienso piensas piensa pensamos pensáis piensan'],
    ['es', 'pensar', 'subjunctive', 'piense pienses piense pensemos penséis piensen'],
    ['es', 'volver', 'present', 'vuelvo vuelves vuelve volvemos volvéis vuelven'],
    ['es', 'pedir', 'preterite', 'pedí pediste pidió pedimos pedisteis pidieron'],
    ['es', 'pedir', 'subjunctive', 'pida pidas pida pidamos pidáis pidan'],
    ['es', 'dormir', 'present', 'duermo duermes duerme dormimos dormís duermen'],
    ['es', 'dormir', 'preterite', 'dormí dormiste durmió dormimos dormisteis durmieron'],
    ['es', 'dormir', 'subjunctive', 'duerma duermas duerma durmamos durmáis duerman'],
    ['es', 'jugar', 'present', 'juego juegas juega jugamos jugáis juegan'],
    ['es', 'jugar', 'preterite', 'jugué jugaste jugó jugamos jugasteis jugaron'],
    ['es', 'jugar', 'subjunctive', 'juegue juegues juegue juguemos juguéis jueguen'],
    ['es', 'acostarse', 'present', 'me acuesto | te acuestas | se acuesta | nos acostamos | os acostáis | se acuestan'],
    ['es', 'despertarse', 'present', 'me despierto | te despiertas | se despierta | nos despertamos | os despertáis | se despiertan'],
    ['es', 'divertirse', 'present', 'me divierto | te diviertes | se divierte | nos divertimos | os divertís | se divierten'],
    ['es', 'divertirse', 'preterite', 'me divertí | te divertiste | se divirtió | nos divertimos | os divertisteis | se divirtieron'],
    ['es', 'despedirse', 'present', 'me despido | te despides | se despide | nos despedimos | os despedís | se despiden'],
    ['es', 'despedirse', 'preterite', 'me despedí | te despediste | se despidió | nos despedimos | os despedisteis | se despidieron'],
    ['es', 'acordarse', 'present', 'me acuerdo | te acuerdas | se acuerda | nos acordamos | os acordáis | se acuerdan'],
    ['es', 'probar', 'present', 'pruebo pruebas prueba probamos probáis prueban'],
    ['es', 'probar', 'subjunctive', 'pruebe pruebes pruebe probemos probéis prueben'],
    ['es', 'soñar', 'present', 'sueño sueñas sueña soñamos soñáis sueñan'],
    ['es', 'volar', 'present', 'vuelo vuelas vuela volamos voláis vuelan'],
    ['es', 'demostrar', 'present', 'demuestro demuestras demuestra demostramos demostráis demuestran'],
    ['es', 'rogar', 'present', 'ruego ruegas ruega rogamos rogáis ruegan'],
    ['es', 'rogar', 'preterite', 'rogué rogaste rogó rogamos rogasteis rogaron'],
    ['es', 'colgar', 'present', 'cuelgo cuelgas cuelga colgamos colgáis cuelgan'],
    ['es', 'doler', 'present', 'duelo dueles duele dolemos doléis duelen'],
    ['es', 'sugerir', 'present', 'sugiero sugieres sugiere sugerimos sugerís sugieren'],
    ['es', 'sugerir', 'preterite', 'sugerí sugeriste sugirió sugerimos sugeristeis sugirieron'],
    ['es', 'convertir', 'present', 'convierto conviertes convierte convertimos convertís convierten'],
    ['es', 'confesar', 'present', 'confieso confiesas confiesa confesamos confesáis confiesan'],
    ['es', 'atravesar', 'present', 'atravieso atraviesas atraviesa atravesamos atravesáis atraviesan'],
    ['es', 'calentar', 'present', 'caliento calientas calienta calentamos calentáis calientan'],
    ['es', 'elegir', 'present', 'elijo eliges elige elegimos elegís eligen'],
    ['es', 'elegir', 'preterite', 'elegí elegiste eligió elegimos elegisteis eligieron'],
    ['es', 'corregir', 'present', 'corrijo corriges corrige corregimos corregís corrigen'],
    ['es', 'medir', 'present', 'mido mides mide medimos medís miden'],
    ['es', 'medir', 'preterite', 'medí mediste midió medimos medisteis midieron'],
    ['es', 'sentir', 'preterite', 'sentí sentiste sintió sentimos sentisteis sintieron'],
    ['es', 'sentir', 'subjunctive', 'sienta sientas sienta sintamos sintáis sientan'],
    ['es', 'buscar', 'preterite', 'busqué buscaste buscó buscamos buscasteis buscaron'],
    ['es', 'buscar', 'subjunctive', 'busque busques busque busquemos busquéis busquen'],
    ['es', 'llegar', 'preterite', 'llegué llegaste llegó llegamos llegasteis llegaron'],
    ['es', 'empezar', 'preterite', 'empecé empezaste empezó empezamos empezasteis empezaron'],
    ['es', 'empezar', 'subjunctive', 'empiece empieces empiece empecemos empecéis empiecen'],
    ['es', 'escoger', 'present', 'escojo escoges escoge escogemos escogéis escogen'],
    ['es', 'escoger', 'subjunctive', 'escoja escojas escoja escojamos escojáis escojan'],
    ['es', 'seguir', 'present', 'sigo sigues sigue seguimos seguís siguen'],
    ['es', 'seguir', 'preterite', 'seguí seguiste siguió seguimos seguisteis siguieron'],
    ['es', 'conocer', 'present', 'conozco conoces conoce conocemos conocéis conocen'],
    ['es', 'conocer', 'subjunctive', 'conozca conozcas conozca conozcamos conozcáis conozcan'],
    ['es', 'leer', 'preterite', 'leí leíste leyó leímos leísteis leyeron'],
    ['es', 'leer', 'imperfect', 'leía leías leía leíamos leíais leían'],
    ['es', 'construir', 'present', 'construyo construyes construye construimos construís construyen'],
    ['es', 'construir', 'preterite', 'construí construiste construyó construimos construisteis construyeron'],
    ['es', 'ser', 'present', 'soy eres es somos sois son'],
    ['es', 'ser', 'preterite', 'fui fuiste fue fuimos fuisteis fueron'],
    ['es', 'ser', 'imperfect', 'era eras era éramos erais eran'],
    ['es', 'ser', 'future', 'seré serás será seremos seréis serán'],
    ['es', 'ser', 'conditional', 'sería serías sería seríamos seríais serían'],
    ['es', 'ser', 'subjunctive', 'sea seas sea seamos seáis sean'],
    ['es', 'estar', 'present', 'estoy estás está estamos estáis están'],
    ['es', 'estar', 'preterite', 'estuve estuviste estuvo estuvimos estuvisteis estuvieron'],
    ['es', 'estar', 'subjunctive', 'esté estés esté estemos estéis estén'],
    ['es', 'ir', 'present', 'voy vas va vamos vais van'],
    ['es', 'ir', 'preterite', 'fui fuiste fue fuimos fuisteis fueron'],
    ['es', 'ir', 'imperfect', 'iba ibas iba íbamos ibais iban'],
    ['es', 'ir', 'future', 'iré irás irá iremos iréis irán'],
    ['es', 'ir', 'subjunctive', 'vaya vayas vaya vayamos vayáis vayan'],
    ['es', 'haber', 'present', 'he has ha hemos habéis han'],
    ['es', 'haber', 'preterite', 'hube hubiste hubo hubimos hubisteis hubieron'],
    ['es', 'haber', 'future', 'habré habrás habrá habremos habréis habrán'],
    ['es', 'haber', 'subjunctive', 'haya hayas haya hayamos hayáis hayan'],
    ['es', 'tener', 'present', 'tengo tienes tiene tenemos tenéis tienen'],
    ['es', 'tener', 'preterite', 'tuve tuviste tuvo tuvimos tuvisteis tuvieron'],
    ['es', 'tener', 'imperfect', 'tenía tenías tenía teníamos teníais tenían'],
    ['es', 'tener', 'future', 'tendré tendrás tendrá tendremos tendréis tendrán'],
    ['es', 'tener', 'conditional', 'tendría tendrías tendría tendríamos tendríais tendrían'],
    ['es', 'tener', 'subjunctive', 'tenga tengas tenga tengamos tengáis tengan'],
    ['es', 'hacer', 'present', 'hago haces hace hacemos hacéis hacen'],
    ['es', 'hacer', 'preterite', 'hice hiciste hizo hicimos hicisteis hicieron'],
    ['es', 'hacer', 'future', 'haré harás hará haremos haréis harán'],
    ['es', 'hacer', 'subjunctive', 'haga hagas haga hagamos hagáis hagan'],
    ['es', 'poder', 'present', 'puedo puedes puede podemos podéis pueden'],
    ['es', 'poder', 'preterite', 'pude pudiste pudo pudimos pudisteis pudieron'],
    ['es', 'poder', 'future', 'podré podrás podrá podremos podréis podrán'],
    ['es', 'poner', 'present', 'pongo pones pone ponemos ponéis ponen'],
    ['es', 'poner', 'preterite', 'puse pusiste puso pusimos pusisteis pusieron'],
    ['es', 'poner', 'future', 'pondré pondrás pondrá pondremos pondréis pondrán'],
    ['es', 'decir', 'present', 'digo dices dice decimos decís dicen'],
    ['es', 'decir', 'preterite', 'dije dijiste dijo dijimos dijisteis dijeron'],
    ['es', 'decir', 'future', 'diré dirás dirá diremos diréis dirán'],
    ['es', 'decir', 'subjunctive', 'diga digas diga digamos digáis digan'],
    ['es', 'venir', 'present', 'vengo vienes viene venimos venís vienen'],
    ['es', 'venir', 'preterite', 'vine viniste vino vinimos vinisteis vinieron'],
    ['es', 'venir', 'future', 'vendré vendrás vendrá vendremos vendréis vendrán'],
    ['es', 'querer', 'preterite', 'quise quisiste quiso quisimos quisisteis quisieron'],
    ['es', 'querer', 'future', 'querré querrás querrá querremos querréis querrán'],
    ['es', 'saber', 'present', 'sé sabes sabe sabemos sabéis saben'],
    ['es', 'saber', 'subjunctive', 'sepa sepas sepa sepamos sepáis sepan'],
    ['es', 'dar', 'present', 'doy das da damos dais dan'],
    ['es', 'dar', 'preterite', 'di diste dio dimos disteis dieron'],
    ['es', 'dar', 'subjunctive', 'dé des dé demos deis den'],
    ['es', 'ver', 'present', 'veo ves ve vemos veis ven'],
    ['es', 'ver', 'preterite', 'vi viste vio vimos visteis vieron'],
    ['es', 'ver', 'imperfect', 'veía veías veía veíamos veíais veían'],
    ['es', 'ver', 'subjunctive', 'vea veas vea veamos veáis vean'],
    ['es', 'salir', 'present', 'salgo sales sale salimos salís salen'],
    ['es', 'salir', 'future', 'saldré saldrás saldrá saldremos saldréis saldrán'],
    ['es', 'traer', 'preterite', 'traje trajiste trajo trajimos trajisteis trajeron'],
    ['es', 'caer', 'present', 'caigo caes cae caemos caéis caen'],
    ['es', 'caer', 'preterite', 'caí caíste cayó caímos caísteis cayeron'],
    ['es', 'oír', 'present', 'oigo oyes oye oímos oís oyen'],
    ['es', 'oír', 'preterite', 'oí oíste oyó oímos oísteis oyeron'],
    ['es', 'reír', 'present', 'río ríes ríe reímos reís ríen'],
    ['es', 'reír', 'preterite', 'reí reíste rio reímos reísteis rieron'],
    ['es', 'reír', 'subjunctive', 'ría rías ría riamos riáis rían'],
    ['es', 'reír', 'future', 'reiré reirás reirá reiremos reiréis reirán'],
    ['es', 'conducir', 'present', 'conduzco conduces conduce conducimos conducís conducen'],
    ['es', 'conducir', 'preterite', 'conduje condujiste condujo condujimos condujisteis condujeron'],
    ['es', 'andar', 'preterite', 'anduve anduviste anduvo anduvimos anduvisteis anduvieron'],
    ['es', 'caber', 'present', 'quepo cabes cabe cabemos cabéis caben'],
    ['es', 'oler', 'present', 'huelo hueles huele olemos oléis huelen'],
    ['es', 'enviar', 'present', 'envío envías envía enviamos enviáis envían'],
    ['es', 'enviar', 'preterite', 'envié enviaste envió enviamos enviasteis enviaron'],
    ['es', 'enviar', 'subjunctive', 'envíe envíes envíe enviemos enviéis envíen'],
    ['es', 'continuar', 'present', 'continúo continúas continúa continuamos continuáis continúan'],
    // prefixes
    ['es', 'mantener', 'present', 'mantengo mantienes mantiene mantenemos mantenéis mantienen'],
    ['es', 'mantener', 'preterite', 'mantuve mantuviste mantuvo mantuvimos mantuvisteis mantuvieron'],
    ['es', 'suponer', 'preterite', 'supuse supusiste supuso supusimos supusisteis supusieron'],
    ['es', 'convenir', 'future', 'convendré convendrás convendrá convendremos convendréis convendrán'],
    ['es', 'sonreír', 'preterite', 'sonreí sonreíste sonrio sonreímos sonreísteis sonrieron'],
    ['es', 'traducir', 'preterite', 'traduje tradujiste tradujo tradujimos tradujisteis tradujeron'],
    // reflexive
    ['es', 'levantarse', 'present', 'me levanto | te levantas | se levanta | nos levantamos | os levantáis | se levantan'],
    // French
    ['fr', 'manger', 'present', 'mange manges mange mangeons mangez mangent'],
    ['fr', 'manger', 'imperfect', 'mangeais mangeais mangeait mangions mangiez mangeaient'],
    ['fr', 'commencer', 'present', 'commence commences commence commençons commencez commencent'],
    ['fr', 'commencer', 'imperfect', 'commençais commençais commençait commencions commenciez commençaient'],
    ['fr', 'acheter', 'present', 'achète achètes achète achetons achetez achètent'],
    ['fr', 'acheter', 'future', 'achèterai achèteras achètera achèterons achèterez achèteront'],
    ['fr', 'acheter', 'subjunctive', 'achète achètes achète achetions achetiez achètent'],
    ['fr', 'préférer', 'present', 'préfère préfères préfère préférons préférez préfèrent'],
    ['fr', 'préférer', 'future', 'préférerai préféreras préférera préférerons préférerez préféreront'],
    ['fr', 'appeler', 'present', 'appelle appelles appelle appelons appelez appellent'],
    ['fr', 'appeler', 'future', 'appellerai appelleras appellera appellerons appellerez appelleront'],
    ['fr', 'jeter', 'present', 'jette jettes jette jetons jetez jettent'],
    ['fr', 'envoyer', 'present', 'envoie envoies envoie envoyons envoyez envoient'],
    ['fr', 'envoyer', 'future', 'enverrai enverras enverra enverrons enverrez enverront'],
    ['fr', 'être', 'present', 'suis es est sommes êtes sont'],
    ['fr', 'être', 'passe-compose', 'ai été | as été | a été | avons été | avez été | ont été'],
    ['fr', 'être', 'imperfect', 'étais étais était étions étiez étaient'],
    ['fr', 'être', 'future', 'serai seras sera serons serez seront'],
    ['fr', 'être', 'subjunctive', 'sois sois soit soyons soyez soient'],
    ['fr', 'avoir', 'present', 'ai as a avons avez ont'],
    ['fr', 'avoir', 'passe-compose', 'ai eu | as eu | a eu | avons eu | avez eu | ont eu'],
    ['fr', 'avoir', 'imperfect', 'avais avais avait avions aviez avaient'],
    ['fr', 'avoir', 'future', 'aurai auras aura aurons aurez auront'],
    ['fr', 'avoir', 'subjunctive', 'aie aies ait ayons ayez aient'],
    ['fr', 'aller', 'present', 'vais vas va allons allez vont'],
    ['fr', 'aller', 'passe-compose', 'suis allé | es allé | est allé | sommes allé | êtes allé | sont allé'],
    ['fr', 'aller', 'future', 'irai iras ira irons irez iront'],
    ['fr', 'aller', 'subjunctive', 'aille ailles aille allions alliez aillent'],
    ['fr', 'faire', 'present', 'fais fais fait faisons faites font'],
    ['fr', 'faire', 'imperfect', 'faisais faisais faisait faisions faisiez faisaient'],
    ['fr', 'faire', 'future', 'ferai feras fera ferons ferez feront'],
    ['fr', 'faire', 'subjunctive', 'fasse fasses fasse fassions fassiez fassent'],
    ['fr', 'pouvoir', 'present', 'peux peux peut pouvons pouvez peuvent'],
    ['fr', 'pouvoir', 'future', 'pourrai pourras pourra pourrons pourrez pourront'],
    ['fr', 'pouvoir', 'subjunctive', 'puisse puisses puisse puissions puissiez puissent'],
    ['fr', 'vouloir', 'present', 'veux veux veut voulons voulez veulent'],
    ['fr', 'vouloir', 'imperfect', 'voulais voulais voulait voulions vouliez voulaient'],
    ['fr', 'vouloir', 'subjunctive', 'veuille veuilles veuille voulions vouliez veuillent'],
    ['fr', 'devoir', 'future', 'devrai devras devra devrons devrez devront'],
    ['fr', 'devoir', 'subjunctive', 'doive doives doive devions deviez doivent'],
    ['fr', 'savoir', 'future', 'saurai sauras saura saurons saurez sauront'],
    ['fr', 'savoir', 'subjunctive', 'sache saches sache sachions sachiez sachent'],
    ['fr', 'venir', 'present', 'viens viens vient venons venez viennent'],
    ['fr', 'venir', 'passe-compose', 'suis venu | es venu | est venu | sommes venu | êtes venu | sont venu'],
    ['fr', 'venir', 'future', 'viendrai viendras viendra viendrons viendrez viendront'],
    ['fr', 'venir', 'subjunctive', 'vienne viennes vienne venions veniez viennent'],
    ['fr', 'prendre', 'present', 'prends prends prend prenons prenez prennent'],
    ['fr', 'prendre', 'subjunctive', 'prenne prennes prenne prenions preniez prennent'],
    ['fr', 'mettre', 'imperfect', 'mettais mettais mettait mettions mettiez mettaient'],
    ['fr', 'mettre', 'passe-compose', 'ai mis | as mis | a mis | avons mis | avez mis | ont mis'],
    ['fr', 'voir', 'imperfect', 'voyais voyais voyait voyions voyiez voyaient'],
    ['fr', 'voir', 'future', 'verrai verras verra verrons verrez verront'],
    ['fr', 'voir', 'subjunctive', 'voie voies voie voyions voyiez voient'],
    ['fr', 'dire', 'present', 'dis dis dit disons dites disent'],
    ['fr', 'dire', 'subjunctive', 'dise dises dise disions disiez disent'],
    ['fr', 'croire', 'subjunctive', 'croie croies croie croyions croyiez croient'],
    ['fr', 'boire', 'imperfect', 'buvais buvais buvait buvions buviez buvaient'],
    ['fr', 'boire', 'subjunctive', 'boive boives boive buvions buviez boivent'],
    ['fr', 'recevoir', 'subjunctive', 'reçoive reçoives reçoive recevions receviez reçoivent'],
    ['fr', 'partir', 'present', 'pars pars part partons partez partent'],
    ['fr', 'partir', 'passe-compose', 'suis parti | es parti | est parti | sommes parti | êtes parti | sont parti'],
    ['fr', 'dormir', 'present', 'dors dors dort dormons dormez dorment'],
    ['fr', 'dormir', 'passe-compose', 'ai dormi | as dormi | a dormi | avons dormi | avez dormi | ont dormi'],
    ['fr', 'ouvrir', 'present', 'ouvre ouvres ouvre ouvrons ouvrez ouvrent'],
    ['fr', 'ouvrir', 'future', 'ouvrirai ouvriras ouvrira ouvrirons ouvrirez ouvriront'],
    ['fr', 'ouvrir', 'passe-compose', 'ai ouvert | as ouvert | a ouvert | avons ouvert | avez ouvert | ont ouvert'],
    ['fr', 'courir', 'future', 'courrai courras courra courrons courrez courront'],
    ['fr', 'mourir', 'subjunctive', 'meure meures meure mourions mouriez meurent'],
    ['fr', 'mourir', 'passe-compose', 'suis mort | es mort | est mort | sommes mort | êtes mort | sont mort'],
    ['fr', 'conduire', 'present', 'conduis conduis conduit conduisons conduisez conduisent'],
    ['fr', 'conduire', 'passe-compose', 'ai conduit | as conduit | a conduit | avons conduit | avez conduit | ont conduit'],
    ['fr', 'construire', 'imperfect', 'construisais construisais construisait construisions construisiez construisaient'],
    // prefixes
    ['fr', 'comprendre', 'present', 'comprends comprends comprend comprenons comprenez comprennent'],
    ['fr', 'comprendre', 'passe-compose', 'ai compris | as compris | a compris | avons compris | avez compris | ont compris'],
    ['fr', 'revenir', 'passe-compose', 'suis revenu | es revenu | est revenu | sommes revenu | êtes revenu | sont revenu'],
    ['fr', 'revenir', 'future', 'reviendrai reviendras reviendra reviendrons reviendrez reviendront'],
    ['fr', 'défaire', 'present', 'défais défais défait défaisons défaites défont'],
    ['fr', 'décrire', 'present', 'décris décris décrit décrivons décrivez décrivent'],
    // reflexive
    ['fr', 'se laver', 'present', 'me lave | te laves | se lave | nous lavons | vous lavez | se lavent'],
    ['fr', 'se laver', 'passe-compose', 'me suis lavé | t\'es lavé | s\'est lavé | nous sommes lavé | vous êtes lavé | se sont lavé'],
    ['fr', 'se lever', 'present', 'me lève | te lèves | se lève | nous levons | vous levez | se lèvent'],
    ["fr", "s'appeler", 'present', "m'appelle | t'appelles | s'appelle | nous appelons | vous appelez | s'appellent"]
  ];
  for (const [lang, verb, tense, spec] of NAMED) cells(lang, verb, tense, spec);

  // payer, both ways (P19-4)
  const pay = C.conjugate('fr', 'payer', 'present');
  eq(pay.forms, w('paie paies paie payons payez paient'), 'payer present, first form');
  eq(pay.alts, [['paye'], ['payes'], ['paye'], [], [], ['payent']], 'payer present, the other form');
  eq(C.conjugate('fr', 'payer', 'future').alts[0], ['payerai'], 'payer future, the other form');
  eq(C.conjugate('fr', 'essayer', 'present').alts[0], ['essaye'], 'essayer, both');
  eq(C.conjugate('fr', 'payer', 'subjunctive').alts[0], ['paye'], 'payer subjunctive: one other form, not a repeat');
  eq(C.conjugate('fr', 'employer', 'present').alts.map((a) => a.length), [0, 0, 0, 0, 0, 0], 'employer has one form (-oyer)');

  // participles and gerunds
  const PART = [['es', 'hablar', 'hablado', 'hablando'], ['es', 'comer', 'comido', 'comiendo'], ['es', 'leer', 'leído', 'leyendo'],
    ['es', 'creer', 'creído', 'creyendo'], ['es', 'construir', 'construido', 'construyendo'], ['es', 'pedir', 'pedido', 'pidiendo'],
    ['es', 'dormir', 'dormido', 'durmiendo'], ['es', 'decir', 'dicho', 'diciendo'], ['es', 'venir', 'venido', 'viniendo'],
    ['es', 'poder', 'podido', 'pudiendo'], ['es', 'ir', 'ido', 'yendo'], ['es', 'traer', 'traído', 'trayendo'],
    ['es', 'abrir', 'abierto', 'abriendo'], ['es', 'escribir', 'escrito', 'escribiendo'], ['es', 'romper', 'roto', 'rompiendo'],
    ['es', 'volver', 'vuelto', 'volviendo'], ['es', 'poner', 'puesto', 'poniendo'], ['es', 'ver', 'visto', 'viendo'],
    ['es', 'hacer', 'hecho', 'haciendo'], ['es', 'morir', 'muerto', 'muriendo'], ['es', 'reír', 'reído', 'riendo'],
    ['es', 'descubrir', 'descubierto', 'descubriendo'], ['es', 'devolver', 'devuelto', 'devolviendo'], ['es', 'resolver', 'resuelto', 'resolviendo'],
    ['fr', 'parler', 'parlé', ''], ['fr', 'finir', 'fini', ''], ['fr', 'vendre', 'vendu', ''], ['fr', 'faire', 'fait', ''],
    ['fr', 'prendre', 'pris', ''], ['fr', 'devoir', 'dû', ''], ['fr', 'conduire', 'conduit', ''], ['fr', 'haïr', 'haï', '']];
  for (const [lang, v, p, g] of PART) {
    eq(C.participle(lang, v), p, `${lang} ${v} participle`);
    eq(C.table(lang, v).gerund, g, `${lang} ${v} gerund`);
  }

  // pronouns, elision (9)
  const pron = (v, t) => C.conjugate('fr', v, t, { pronouns: true }).forms;
  eq(pron('se laver', 'present'), ['je me lave', 'tu te laves', 'il se lave', 'nous nous lavons', 'vous vous lavez', 'ils se lavent'], 'se laver with subjects');
  eq(pron("s'appeler", 'present'), ["je m'appelle", "tu t'appelles", "il s'appelle", 'nous nous appelons', 'vous vous appelez', "ils s'appellent"], "s'appeler with subjects");
  eq(pron('habiter', 'present'), ["j'habite", 'tu habites', 'il habite', 'nous habitons', 'vous habitez', 'ils habitent'], 'habiter elides');
  eq(pron('aimer', 'present')[0], "j'aime", 'aimer elides');
  eq(pron('haïr', 'present'), ['je hais', 'tu hais', 'il hait', 'nous haïssons', 'vous haïssez', 'ils haïssent'], 'haïr (aspirate h) does not elide');
  eq(pron('se laver', 'passe-compose'), ['je me suis lavé', "tu t'es lavé", "il s'est lavé", 'nous nous sommes lavé', 'vous vous êtes lavé', 'ils se sont lavé'], 'se laver in the passé composé');
  eq(C.conjugate('es', 'hablar', 'present', { pronouns: true }).forms[0], 'yo hablo', 'Spanish subject');
  eq(C.conjugate('es', 'levantarse', 'present', { pronouns: true }).forms[4], 'vosotros os levantáis', 'Spanish reflexive with subject');

  // ---- tenses beyond the six: offered, never in a default list or table (goldens typed by the session; the teacher's to check)
  const six = (lang) => C.languages().find((l) => l.id === lang).tenses.map((t) => t.id);
  const extras = (lang) => C.languages().find((l) => l.id === lang).extraTenses.map((t) => t.id);
  eq(six('es'), ['present', 'preterite', 'imperfect', 'future', 'conditional', 'subjunctive'], 'es the six do not move');
  eq(C.table('es', 'hablar').tenses.map((t) => t.id), six('es'), 'a default table holds the six only');
  eq(extras('es'), ['present-perfect', 'pluperfect', 'present-perfect-subjunctive', 'pluperfect-subjunctive', 'imperfect-subjunctive', 'command', 'infinitive-pronoun'], 'es extra tenses');
  cells('es', 'hablar', 'present-perfect', 'he hablado | has hablado | ha hablado | hemos hablado | habéis hablado | han hablado');
  cells('es', 'tener', 'present-perfect', 'he tenido | has tenido | ha tenido | hemos tenido | habéis tenido | han tenido');
  cells('es', 'abrir', 'present-perfect', 'he abierto | has abierto | ha abierto | hemos abierto | habéis abierto | han abierto');
  cells('es', 'levantarse', 'present-perfect', 'me he levantado | te has levantado | se ha levantado | nos hemos levantado | os habéis levantado | se han levantado');
  cells('es', 'hablar', 'imperfect-subjunctive', 'hablara | hablaras | hablara | habláramos | hablarais | hablaran');
  cells('es', 'comer', 'imperfect-subjunctive', 'comiera | comieras | comiera | comiéramos | comierais | comieran');
  cells('es', 'ser', 'imperfect-subjunctive', 'fuera | fueras | fuera | fuéramos | fuerais | fueran');
  cells('es', 'tener', 'imperfect-subjunctive', 'tuviera | tuvieras | tuviera | tuviéramos | tuvierais | tuvieran');
  cells('es', 'decir', 'imperfect-subjunctive', 'dijera | dijeras | dijera | dijéramos | dijerais | dijeran');
  cells('es', 'dormir', 'imperfect-subjunctive', 'durmiera | durmieras | durmiera | durmiéramos | durmierais | durmieran');
  cells('es', 'leer', 'imperfect-subjunctive', 'leyera | leyeras | leyera | leyéramos | leyerais | leyeran');
  cells('es', 'hablar', 'command', ' | habla | hable | hablemos | hablad | hablen');
  cells('es', 'comer', 'command', ' | come | coma | comamos | comed | coman');
  cells('es', 'pensar', 'command', ' | piensa | piense | pensemos | pensad | piensen');
  cells('es', 'ser', 'command', ' | sé | sea | seamos | sed | sean');
  cells('es', 'ir', 'command', ' | ve | vaya | vamos | id | vayan');
  cells('es', 'decir', 'command', ' | di | diga | digamos | decid | digan');
  cells('es', 'hacer', 'command', ' | haz | haga | hagamos | haced | hagan');
  cells('es', 'mantener', 'command', ' | mantén | mantenga | mantengamos | mantened | mantengan');
  cells('es', 'proponer', 'command', ' | propón | proponga | propongamos | proponed | propongan');
  eq(C.conjugate('es', 'ir', 'command').alts[3], ['vayamos'], 'es ir nosotros command has both forms');
  eq(C.conjugate('es', 'hablar', 'command').notes.map((n) => n.kind), ['defective', 'regular', 'regular', 'regular', 'regular', 'regular'], 'es a command has no first person singular');
  eq(forms('es', 'levantarse', 'command'), ['', 'levántate', 'levántese', 'levantémonos', 'levantaos', 'levántense'], 'es a reflexive command takes its pronoun on the end');
  eq(C.conjugate('es', 'hablar', 'command').reviewed, false, 'es an extra tense is unreviewed too');
  eq(C.validate('es', { infinitive: 'hablar', forms: { command: { 1: 'habla' } } }), [], 'a teacher may correct an extra tense');
  // German: the Plusquamperfekt, the passive and the imperative
  eq(extras('de'), ['konjunktiv2', 'pluperfect', 'passive', 'passive-preterite', 'imperative'], 'de extra tenses');
  eq(six('de'), ['present', 'perfect', 'preterite', 'future', 'conditional', 'subjunctive'], 'de the six do not move');
  cells('de', 'machen', 'pluperfect', 'hatte gemacht | hattest gemacht | hatte gemacht | hatten gemacht | hattet gemacht | hatten gemacht');
  cells('de', 'fahren', 'pluperfect', 'war gefahren | warst gefahren | war gefahren | waren gefahren | wart gefahren | waren gefahren');
  cells('de', 'aufmachen', 'pluperfect', 'hatte aufgemacht | hattest aufgemacht | hatte aufgemacht | hatten aufgemacht | hattet aufgemacht | hatten aufgemacht');
  cells('de', 'sich waschen', 'pluperfect', 'hatte mich gewaschen | hattest dich gewaschen | hatte sich gewaschen | hatten uns gewaschen | hattet euch gewaschen | hatten sich gewaschen');
  cells('de', 'machen', 'passive', 'werde gemacht | wirst gemacht | wird gemacht | werden gemacht | werdet gemacht | werden gemacht');
  cells('de', 'sehen', 'passive-preterite', 'wurde gesehen | wurdest gesehen | wurde gesehen | wurden gesehen | wurdet gesehen | wurden gesehen');
  cells('de', 'machen', 'imperative', ' | mach |  | machen wir | macht | machen Sie');
  cells('de', 'arbeiten', 'imperative', ' | arbeite |  | arbeiten wir | arbeitet | arbeiten Sie');
  cells('de', 'sprechen', 'imperative', ' | sprich |  | sprechen wir | sprecht | sprechen Sie');
  cells('de', 'lesen', 'imperative', ' | lies |  | lesen wir | lest | lesen Sie');
  cells('de', 'fahren', 'imperative', ' | fahr |  | fahren wir | fahrt | fahren Sie');
  cells('de', 'nehmen', 'imperative', ' | nimm |  | nehmen wir | nehmt | nehmen Sie');
  cells('de', 'sammeln', 'imperative', ' | sammle |  | sammeln wir | sammelt | sammeln Sie');
  cells('de', 'sein', 'imperative', ' | sei |  | seien wir | seid | seien Sie');
  cells('de', 'aufmachen', 'imperative', ' | mach auf |  | machen wir auf | macht auf | machen Sie auf');
  eq(C.conjugate('de', 'können', 'imperative').notes.map((n) => n.kind), Array(6).fill('defective'), 'de a modal has no imperative');
  eq(C.conjugate('de', 'sein', 'passive').forms, Array(6).fill(''), 'de sein has no passive');
  // the reflexive imperative (AI-88): the pronoun after the verb, and after wir / Sie
  cells('de', 'sich setzen', 'imperative', ' | setz dich |  | setzen wir uns | setzt euch | setzen Sie sich');
  cells('de', 'sich waschen', 'imperative', ' | wasch dich |  | waschen wir uns | wascht euch | waschen Sie sich');
  cells('de', 'sich freuen', 'imperative', ' | freu dich |  | freuen wir uns | freut euch | freuen Sie sich');
  cells('de', 'sich anziehen', 'imperative', ' | zieh dich an |  | ziehen wir uns an | zieht euch an | ziehen Sie sich an');
  cells('de', 'sich sammeln', 'imperative', ' | sammle dich |  | sammeln wir uns | sammelt euch | sammeln Sie sich');
  cells('de', 'sich (dat.) vorstellen', 'imperative', ' | stell dir vor |  | stellen wir uns vor | stellt euch vor | stellen Sie sich vor');
  cells('de', 'sich merken', 'imperative', ' | merk dir |  | merken wir uns | merkt euch | merken Sie sich');
  eq(C.conjugate('de', 'sich setzen', 'imperative').reviewed, false, 'de a reflexive imperative is unreviewed');
  eq(C.conjugate('de', 'sich waschen', 'imperative').complete, true, 'de a reflexive imperative is built');
  eq(forms('de', 'sich setzen', 'present')[0], 'setze mich', 'de the reflexive present is untouched');
  eq(C.conjugate('de', 'sich waschen', 'passive').complete, false, 'de a reflexive passive is still refused, not guessed');
  // the gaps of increment 3: verbs that only look prefixed, a longer separable prefix, Latin compounds by prefix
  eq(forms('de', 'bellen', 'perfect')[2], 'hat gebellt', 'de bellen is bell-en, not be-llen');
  eq(forms('de', 'ernten', 'perfect')[0], 'habe geerntet', 'de ernten takes ge- and the e');
  eq(forms('de', 'betteln', 'perfect')[0], 'habe gebettelt', 'de betteln takes ge-');
  eq(forms('de', 'bestellen', 'perfect')[0], 'habe bestellt', 'de bestellen still has no ge-');
  eq(forms('de', 'beißen', 'perfect')[0], 'habe gebissen', 'de beißen is strong');
  eq(forms('de', 'gelten', 'present')[2], 'gilt', 'de gelten changes its vowel');
  eq(forms('de', 'entgegenkommen', 'perfect')[0], 'bin entgegengekommen', 'de entgegen- is a separable prefix');
  eq(forms('de', 'entgegenkommen', 'present')[2], 'kommt entgegen', 'de entgegenkommen puts it last');
  eq(forms('de', 'herauskommen', 'present')[0], 'komme heraus', 'de heraus- is a separable prefix');
  cells('la', 'adducere', 'present', 'addūcō | addūcis | addūcit | addūcimus | addūcitis | addūcunt');
  cells('la', 'adducere', 'perfect', 'addūxī | addūxistī | addūxit | addūximus | addūxistis | addūxērunt');
  cells('la', 'committere', 'perfect', 'commīsī | commīsistī | commīsit | commīsimus | commīsistis | commīsērunt');
  cells('la', 'describere', 'perfect', 'descrīpsī | descrīpsistī | descrīpsit | descrīpsimus | descrīpsistis | descrīpsērunt');
  cells('la', 'apponere', 'future', 'apponam | apponēs | apponet | apponēmus | apponētis | apponent');
  cells('la', 'accedere', 'perfect', 'accessī | accessistī | accessit | accessimus | accessistis | accessērunt');
  cells('la', 'convenire', 'perfect', 'convēnī | convēnistī | convēnit | convēnimus | convēnistis | convēnērunt');
  cells('la', 'conficere', 'present', 'conficiō | conficis | conficit | conficimus | conficitis | conficiunt');
  cells('la', 'conficere', 'perfect', 'confēcī | confēcistī | confēcit | confēcimus | confēcistis | confēcērunt');
  cells('la', 'recipere', 'perfect', 'recēpī | recēpistī | recēpit | recēpimus | recēpistis | recēpērunt');
  cells('la', 'adducere', 'imperfect-subjunctive', 'addūcerem | addūcerēs | addūceret | addūcerēmus | addūcerētis | addūcerent');
  eq(C.conjugate('la', 'adducere', 'perfect').known, true, 'la a compound by prefix is known through its verb');
  eq(C.conjugate('la', 'adducere', 'present').notes[0].kind, 'derived', 'la a compound by prefix is noted as derived');
  eq(C.conjugate('la', 'xducere', 'perfect').known, false, 'la a prefix not on the list is not a compound');
  // Italian: the congiuntivo imperfetto and the imperativo
  eq(extras('it'), ['pluperfect', 'past-subjunctive', 'pluperfect-subjunctive', 'imperfect-subjunctive', 'command', 'infinitive-pronoun'], 'it extra tenses');
  eq(six('it'), ['present', 'passato-prossimo', 'imperfect', 'future', 'conditional', 'subjunctive'], 'it the six do not move');
  cells('it', 'parlare', 'imperfect-subjunctive', 'parlassi | parlassi | parlasse | parlassimo | parlaste | parlassero');
  cells('it', 'vendere', 'imperfect-subjunctive', 'vendessi | vendessi | vendesse | vendessimo | vendeste | vendessero');
  cells('it', 'finire', 'imperfect-subjunctive', 'finissi | finissi | finisse | finissimo | finiste | finissero');
  cells('it', 'fare', 'imperfect-subjunctive', 'facessi | facessi | facesse | facessimo | faceste | facessero');
  cells('it', 'essere', 'imperfect-subjunctive', 'fossi | fossi | fosse | fossimo | foste | fossero');
  cells('it', 'dare', 'imperfect-subjunctive', 'dessi | dessi | desse | dessimo | deste | dessero');
  cells('it', 'lavarsi', 'imperfect-subjunctive', 'mi lavassi | ti lavassi | si lavasse | ci lavassimo | vi lavaste | si lavassero');
  cells('it', 'parlare', 'command', ' | parla | parli | parliamo | parlate | parlino');
  cells('it', 'vendere', 'command', ' | vendi | venda | vendiamo | vendete | vendano');
  cells('it', 'finire', 'command', ' | finisci | finisca | finiamo | finite | finiscano');
  cells('it', 'essere', 'command', " | sii | sia | siamo | siate | siano");
  cells('it', 'dire', 'command', " | di' | dica | diciamo | dite | dicano");
  cells('it', 'fare', 'command', " | fa' | faccia | facciamo | fate | facciano");
  eq(C.conjugate('it', 'andare', 'command').alts[1], ['vai'], 'it andare has va\' and vai');
  eq(forms('it', 'lavarsi', 'command'), ['', 'lavati', 'si lavi', 'laviamoci', 'lavatevi', 'si lavino'], 'it a reflexive imperativo joins or fronts its pronoun');
  // French: the impératif
  eq(extras('fr'), ['pluperfect', 'past-subjunctive', 'command', 'negative-command'], 'fr extra tenses');
  eq(six('fr'), ['present', 'passe-compose', 'imperfect', 'future', 'conditional', 'subjunctive'], 'fr the six do not move');
  cells('fr', 'parler', 'command', ' | parle |  | parlons | parlez | ');
  cells('fr', 'finir', 'command', ' | finis |  | finissons | finissez | ');
  cells('fr', 'vendre', 'command', ' | vends |  | vendons | vendez | ');
  cells('fr', 'aller', 'command', ' | va |  | allons | allez | ');
  cells('fr', 'ouvrir', 'command', ' | ouvre |  | ouvrons | ouvrez | ');
  cells('fr', 'être', 'command', ' | sois |  | soyons | soyez | ');
  cells('fr', 'avoir', 'command', ' | aie |  | ayons | ayez | ');
  cells('fr', 'manger', 'command', ' | mange |  | mangeons | mangez | ');
  eq(forms('fr', 'se lever', 'command'), ['', 'lève-toi', '', 'levons-nous', 'levez-vous', ''], 'fr a reflexive impératif takes -toi, -nous, -vous');
  // Latin: the subjunctive, the passive, the deponents
  eq(extras('la'), ['perfect-passive', 'pluperfect-passive', 'future-perfect-passive', 'imperative', 'future-imperative', 'present-subjunctive', 'imperfect-subjunctive', 'present-passive', 'imperfect-passive', 'future-passive'], 'la extra tenses');
  eq(six('la'), ['present', 'imperfect', 'future', 'perfect', 'pluperfect', 'future-perfect'], 'la the six do not move');
  cells('la', 'amare', 'present-subjunctive', 'amem | amēs | amet | amēmus | amētis | ament');
  cells('la', 'monere', 'present-subjunctive', 'moneam | moneās | moneat | moneāmus | moneātis | moneant');
  cells('la', 'regere', 'present-subjunctive', 'regam | regās | regat | regāmus | regātis | regant');
  cells('la', 'capere', 'present-subjunctive', 'capiam | capiās | capiat | capiāmus | capiātis | capiant');
  cells('la', 'audire', 'present-subjunctive', 'audiam | audiās | audiat | audiāmus | audiātis | audiant');
  cells('la', 'esse', 'present-subjunctive', 'sim | sīs | sit | sīmus | sītis | sint');
  cells('la', 'amare', 'imperfect-subjunctive', 'amārem | amārēs | amāret | amārēmus | amārētis | amārent');
  cells('la', 'monere', 'imperfect-subjunctive', 'monērem | monērēs | monēret | monērēmus | monērētis | monērent');
  cells('la', 'dicere', 'imperfect-subjunctive', 'dīcerem | dīcerēs | dīceret | dīcerēmus | dīcerētis | dīcerent');
  cells('la', 'audire', 'imperfect-subjunctive', 'audīrem | audīrēs | audīret | audīrēmus | audīrētis | audīrent');
  cells('la', 'esse', 'imperfect-subjunctive', 'essem | essēs | esset | essēmus | essētis | essent');
  cells('la', 'amare', 'present-passive', 'amor | amāris | amātur | amāmur | amāminī | amantur');
  cells('la', 'monere', 'present-passive', 'moneor | monēris | monētur | monēmur | monēminī | monentur');
  cells('la', 'regere', 'present-passive', 'regor | regeris | regitur | regimur | regiminī | reguntur');
  cells('la', 'capere', 'present-passive', 'capior | caperis | capitur | capimur | capiminī | capiuntur');
  cells('la', 'audire', 'present-passive', 'audior | audīris | audītur | audīmur | audīminī | audiuntur');
  cells('la', 'amare', 'imperfect-passive', 'amābar | amābāris | amābātur | amābāmur | amābāminī | amābantur');
  cells('la', 'regere', 'imperfect-passive', 'regēbar | regēbāris | regēbātur | regēbāmur | regēbāminī | regēbantur');
  cells('la', 'amare', 'future-passive', 'amābor | amāberis | amābitur | amābimur | amābiminī | amābuntur');
  cells('la', 'regere', 'future-passive', 'regar | regēris | regētur | regēmur | regēminī | regentur');
  cells('la', 'audire', 'future-passive', 'audiar | audiēris | audiētur | audiēmur | audiēminī | audientur');
  cells('la', 'ferre', 'present-passive', 'feror | ferris | fertur | ferimur | feriminī | feruntur');
  eq(forms('la', 'esse', 'present-passive'), Array(6).fill(''), 'la esse has no passive');
  eq(forms('la', 'stare', 'present-passive'), Array(6).fill(''), 'la stare has no passive');
  cells('la', 'loqui', 'present', 'loquor | loqueris | loquitur | loquimur | loquiminī | loquuntur');
  cells('la', 'loqui', 'imperfect', 'loquēbar | loquēbāris | loquēbātur | loquēbāmur | loquēbāminī | loquēbantur');
  cells('la', 'loqui', 'future', 'loquar | loquēris | loquētur | loquēmur | loquēminī | loquentur');
  cells('la', 'conari', 'present', 'cōnor | cōnāris | cōnātur | cōnāmur | cōnāminī | cōnantur');
  cells('la', 'vereri', 'present', 'vereor | verēris | verētur | verēmur | verēminī | verentur');
  cells('la', 'mori', 'present', 'morior | moreris | moritur | morimur | moriminī | moriuntur');
  cells('la', 'sequi', 'future', 'sequar | sequēris | sequētur | sequēmur | sequēminī | sequentur');
  eq(forms('la', 'loqui', 'present-subjunctive'), Array(6).fill(''), 'la a deponent subjunctive is not built, so it is empty');
  eq(C.conjugate('la', 'loqui', 'present-subjunctive').notes.map((n) => n.kind), Array(6).fill('defective'), 'la a deponent subjunctive says none');
  eq(forms('la', 'amare', 'present')[0], 'amō', 'la a deponent record does not touch an active verb');
  eq(C.conjugate('es', 'hablar', 'present', { slots: [0, 2] }).forms, ['hablo', '', 'habla', '', '', ''], 'opts.slots');

  // (7) defective
  eq(forms('es', 'llover', 'present'), ['', '', 'llueve', '', '', ''], 'llover present');
  eq(forms('es', 'llover', 'preterite'), ['', '', 'llovió', '', '', ''], 'llover preterite');
  eq(C.conjugate('es', 'llover', 'present').complete, true, 'a defective verb is complete');
  eq(C.conjugate('es', 'llover', 'present').notes.filter((n) => n.kind === 'defective').length, 5, 'llover: five defective cells');
  eq(forms('es', 'nevar', 'present')[2], 'nieva', 'nevar');
  eq(forms('es', 'soler', 'present'), w('suelo sueles suele solemos soléis suelen'), 'soler present');
  eq(forms('es', 'soler', 'future'), ['', '', '', '', '', ''], 'soler has no future');
  eq(C.conjugate('fr', 'falloir', 'present').forms, ['', '', 'faut', '', '', ''], 'falloir');
  eq([forms('fr', 'falloir', 'imperfect')[2], forms('fr', 'falloir', 'future')[2], forms('fr', 'falloir', 'conditional')[2], forms('fr', 'falloir', 'subjunctive')[2], forms('fr', 'falloir', 'passe-compose')[2]],
    ['fallait', 'faudra', 'faudrait', 'faille', 'a fallu'], 'falloir, every tense');
  eq([forms('fr', 'pleuvoir', 'present')[2], forms('fr', 'pleuvoir', 'imperfect')[2], forms('fr', 'pleuvoir', 'future')[2], forms('fr', 'pleuvoir', 'subjunctive')[2]], ['pleut', 'pleuvait', 'pleuvra', 'pleuve'], 'pleuvoir');

  // notes: which rule made a cell
  const kinds = (lang, v, t) => C.conjugate(lang, v, t).notes.map((n) => n.kind);
  eq(kinds('es', 'hablar', 'present'), Array(6).fill('regular'), 'a regular verb notes regular');
  eq(kinds('es', 'pensar', 'present'), ['stem', 'stem', 'stem', 'regular', 'regular', 'stem'], 'pensar notes the boot');
  eq(kinds('es', 'buscar', 'preterite'), ['spelling', 'regular', 'regular', 'regular', 'regular', 'regular'], 'buscar notes the spelling change');
  eq(C.conjugate('es', 'buscar', 'preterite').notes[0].from, 'c>qu', 'buscar names the rule');
  eq(kinds('es', 'tener', 'preterite'), Array(6).fill('irregular'), 'tener preterite');
  eq(kinds('es', 'mantener', 'imperfect'), Array(6).fill('derived'), 'mantener is derived from tener');
  eq(C.conjugate('es', 'mantener', 'present').notes[0].from, 'tener', 'a derived verb names its base');
  eq(kinds('fr', 'aller', 'passe-compose'), Array(6).fill('agreement'), 'être auxiliary notes agreement');
  eq(kinds('fr', 'parler', 'passe-compose'), Array(6).fill('regular'), 'avoir auxiliary notes regular');
  eq(kinds('es', 'zumbar', 'present'), Array(6).fill('assumed'), 'an unknown verb is assumed');
  eq(C.conjugate('es', 'zumbar', 'present').known, false, 'an unknown verb is not known');
  eq(C.conjugate('es', 'zumbar', 'present').forms, w('zumbo zumbas zumba zumbamos zumbáis zumban'), 'an unknown -ar verb is conjugated as regular');
  eq(kinds('fr', 'blanchir', 'present'), Array(6).fill('assumed'), 'an unknown French -ir is assumed to be finir');
  eq(C.conjugate('es', 'hablar', 'present').known, true, 'a known regular verb is known');
  for (const v of ['acostarse', 'despertarse', 'divertirse', 'despedirse', 'acordarse', 'probar', 'soñar', 'volar', 'demostrar', 'rogar', 'colgar', 'doler', 'sugerir', 'convertir', 'confesar', 'atravesar', 'calentar', 'elegir', 'corregir', 'medir', 'almorzar', 'contar', 'costar', 'encontrar', 'mostrar', 'recordar', 'volver', 'devolver', 'dormir', 'morir', 'cerrar', 'comenzar', 'empezar', 'entender', 'perder', 'preferir', 'querer', 'sentir', 'mentir', 'pedir', 'repetir', 'servir', 'seguir', 'vestirse', 'jugar'])
    eq(C.conjugate('es', v, 'present').known, true, 'es ' + v + ' is on the pattern list');
  for (const v of ["s'habiller", 'se réveiller', 'se coucher', 'se dépêcher']) eq(C.conjugate('fr', v, 'present').known, true, 'fr ' + v + ' is known');
  ok(C.conjugate('es', 'table', 'present').complete === false, 'a noun is not a verb');
  eq(C.classify('es', 'table'), null, 'classify: a noun is null');

  // (10) classify, lookup
  eq(C.classify('es', 'hablar'), { 'class': 'ar', stem: 'habl', reflexive: false, base: 'hablar' }, 'classify hablar');
  eq(C.classify('es', 'levantarse'), { 'class': 'ar', stem: 'levant', reflexive: true, base: 'levantar' }, 'classify levantarse');
  eq(C.classify('es', 'reír'), { 'class': 'ir', stem: 're', reflexive: false, base: 'reír' }, 'classify reír');
  eq(C.classify('fr', 'se lever'), { 'class': 'er', stem: 'lev', reflexive: true, base: 'lever' }, 'classify se lever');
  eq(C.classify('fr', "s'appeler").reflexive, true, "classify s'appeler");
  eq(C.classify('fr', 'finir')['class'], 'ir', 'classify finir');
  eq(C.classify('fr', 'devoir'), null, 'classify: an -oir verb is known only by its record');
  eq(C.lookup('es', 'dormir').stemChange, 'o>ue', 'lookup dormir');
  eq(C.lookup('es', 'mantener').as, 'tener', 'lookup mantener');
  eq(C.lookup('es', 'mantener').forms.present[0], 'mantengo', 'lookup mantener, prefix glued');
  eq(C.lookup('es', 'remover'), null, 'remover is not derived from ver');
  eq(C.lookup('es', 'llover').stemChange, 'o>ue', 'llover is its own record');
  eq(C.lookup('es', 'bendecir'), null, 'bendecir is not derived from decir');
  eq(C.lookup('fr', 'revenir').auxiliary, 'être', 'revenir keeps être');
  eq(C.lookup('fr', 'table'), null, 'lookup: not a verb');
  eq(C.lookup('es', 'zumbar'), null, 'lookup: not in the pack');

  // (11) match
  const m = (typed, exp, lang = 'es') => C.match(typed, exp, { lang });
  const verdicts = [
    ['hablo', 'hablo', 'correct', ''], ['Hablo', 'hablo', 'correct', ''], ['hablo ', 'hablo', 'correct', ''], ['  hablo   ', 'hablo', 'correct', ''],
    ['hable', 'hablé', 'close', 'accent'], ['tenia', 'tenía', 'close', 'accent'],
    ['ano', 'año', 'wrong', ''], ['pinguino', 'pingüino', 'correct', 'diaeresis'], ['pinguino', 'pingüinó', 'close', 'accent'], ['pingüino', 'pinguino', 'close', 'accent'], ['pingüino', 'pingüino', 'correct', ''],
    ['levanto', 'me levanto', 'close', 'pronoun'], ['me levanto', 'levanto', 'close', 'pronoun'], ['yo hablo', 'hablo', 'close', 'pronoun'],
    ['', 'hablo', 'wrong', ''], ['   ', 'hablo', 'wrong', ''], ['hablas', 'hablo', 'wrong', '']
  ];
  for (const [t, e, v, r] of verdicts) { const got = m(t, e); ok(got.verdict === v && got.reason === r, `match(${JSON.stringify(t)}, ${e}) was ${got.verdict}/${got.reason}, wanted ${v}/${r}`); }
  const frv = [
    ['garcon', 'garçon', 'wrong', ''], ['garçon', 'garçon', 'correct', ''], ['j’habite', "j'habite", 'correct', ''], ['je habite', "j'habite", 'close', 'elision'],
    ["j'habite", 'habite', 'close', 'pronoun'], ['habite', "j'habite", 'close', 'pronoun'], ['il sappelle', "il s'appelle", 'wrong', ''],
    ['etais', 'étais', 'close', 'accent'], ['ca', 'ça', 'wrong', ''], ['PARLÉ', 'parlé', 'correct', ''], ['ai parle', 'ai parlé', 'close', 'accent']
  ];
  for (const [t, e, v, r] of frv) { const got = m(t, e, 'fr'); ok(got.verdict === v && got.reason === r, `fr match(${JSON.stringify(t)}, ${e}) was ${got.verdict}/${got.reason}, wanted ${v}/${r}`); }
  // two accepted forms: either is correct, and the other is shown when only one is typed
  eq(m('paye', ['paie', 'paye'], 'fr').verdict, 'correct', 'payer: the second form is correct');
  eq(m('paie', 'paie / paye', 'fr').verdict, 'correct', 'payer: a pair string splits');
  eq(m('pâie', ['paie', 'paye'], 'fr').expected, 'paie', 'match reports the form it matched');
  eq(m('pinguino', 'pingüino').expected, 'pingüino', 'match reports the expected form, so the ü form can be shown beside an answer typed with u');
  eq(m('Pinguino', 'pingüino', 'es').verdict, 'correct', 'ü lenient: capitals do not matter either');
  eq(C.normalize('  J’HABITE  '), "j'habite", 'normalize');
  eq(C.stripAccents('piñata'), 'piñata', 'stripAccents keeps ñ');
  eq(C.stripAccents('garçon é ü'), 'garçon e u', 'stripAccents keeps ç and strips vowels');

  // (12) teacher overlay
  const base = C.lookup('es', 'tener');
  const mine = C.merge(base, { infinitive: 'tener', forms: { present: { 0: 'tenjo' } } });
  eq(forms('es', mine, 'present')[0], 'tenjo', 'merge: the teacher\'s cell first');
  eq(C.conjugate('es', mine, 'present').notes[0].kind, 'teacher', 'merge: the cell is noted teacher');
  eq(forms('es', mine, 'present')[1], 'tienes', 'merge: the rest stays');
  eq(forms('es', mine, 'subjunctive')[0], 'tenja', 'merge: a derived tense follows the teacher\'s yo');
  eq(base.forms.present[0], 'tengo', 'merge copies, the built-in is untouched');
  eq(forms('es', C.merge({ infinitive: 'hablar' }, { infinitive: 'hablar', forms: { future: { 1: 'hablarás!' } } }), 'future')[1], 'hablarás!', 'a new regular verb is one field');
  eq(C.validate('es', { infinitive: 'hablar', forms: { present: { 0: 'hablo' } } }), [], 'validate: a good record');
  ok(C.validate('es', { infinitive: 'hablar', forms: { present: ['a', 'b', 'c', 'd', 'e', 'f', 'g'] } }).some((p) => /seventh/.test(p)), 'validate: a seventh form');
  ok(C.validate('es', { infinitive: 'hablar', forms: { aorist: { 0: 'x' } } }).some((p) => /aorist/.test(p)), 'validate: an unknown tense');
  ok(C.validate('es', { infinitive: 'hablar', forms: { present: { 6: 'x' } } }).some((p) => /slot 6/.test(p)), 'validate: slot 6');
  ok(C.validate('es', { infinitive: 'hablar', stemChange: 'o>ue' }).some((p) => /no o/.test(p)), 'validate: a stem change on a vowel the stem does not have');
  ok(C.validate('es', { infinitive: 'hablar', stems: { aorist: 'x' } }).some((p) => /aorist/.test(p)), 'validate: stems for an unknown tense');
  ok(C.validate('es', { infinitive: 'table' }).length > 0, 'validate: not a verb');
  ok(C.validate('es', {}).length > 0, 'validate: nothing');

  // (13) pack integrity
  for (const lang of ['es', 'fr']) {
    const src = read(lang === 'es' ? '_shared/conjugate-es.js' : '_shared/conjugate-fr.js');
    ok(src.length < 24 * 1024, `${lang} pack is under 24 KB (${src.length})`);
    const names = [...src.matchAll(/\brec\('([^']+)'/g)].map((x) => x[1]);
    const seen = new Set();
    for (const n of names) { ok(!seen.has(n), `${lang}: ${n} is declared twice`); seen.add(n); }
    const L = C.languages().find((l) => l.id === lang);
    for (const t of L.tenses) ok(t.id && t.name && t.mood, `${lang}: tense ${t.id} has a name and a mood`);
    eq(L.tenses.length, 6, `${lang} declares the six tenses`);
    ok(L.reviewed === false && L.status === 'unreviewed', `${lang} is unreviewed`);
  }
  const SKIP_INV = new Set(['crire']);
  const ESV = [...read('_shared/conjugate-es.js').matchAll(/\brec\('(-?[^']+)'/g)].map((x) => x[1]);
  const FRV = [...read('_shared/conjugate-fr.js').matchAll(/\brec\('(-?[^']+)'/g)].map((x) => x[1]);
  const allEs = ESV.concat('enviar esquiar guiar confiar variar continuar actuar graduar pensar cerrar empezar comenzar entender perder sentar defender encender negar sentir preferir mentir contar encontrar recordar almorzar costar mostrar mover dormir pedir servir repetir vestir seguir competir'.split(' '));
  const allFr = FRV.concat('partir sortir dormir servir sentir ouvrir offrir couvrir souffrir acheter lever mener préférer espérer répéter appeler jeter envoyer arriver entrer monter descendre rester tomber retourner passer rentrer'.split(' '));
  const sweep = (lang, list) => {
    const info = C.languages().find((l) => l.id === lang);
    const ids = info.tenses.concat(info.extraTenses).map((t) => t.id);
    for (const v of new Set(list)) {
      if (v.charAt(0) === '-' || SKIP_INV.has(v)) continue;
      const rec = C.lookup(lang, v);
      ok(!!rec, `${lang} ${v}: has a record`);
      if (!rec) continue;
      eq(C.validate(lang, rec), [], `${lang} ${v} validates`);
      ok(!!C.participle(lang, v), `${lang} ${v}: has a participle`);
      for (const t of ids) {
        const r = C.conjugate(lang, v, t);
        if (r.problem === 'not built for a reflexive verb' || r.problem === 'only for a reflexive verb') continue;
        ok(r.complete, `${lang} ${v} ${t}: complete`);
        r.forms.forEach((f, i) => {
          if (r.notes.some((n) => n.slot === i && n.kind === 'defective')) return;
          ok(f && lowerOk(f), `${lang} ${v} ${t} slot ${i}: lowercase NFC, not empty (${f})`);
        });
      }
    }
  };
  ok(new Set(allEs).size >= 60, `es has a real inventory (${new Set(allEs).size})`);
  ok(new Set(allFr).size >= 55, `fr has a real inventory (${new Set(allFr).size})`);
  sweep('es', allEs); sweep('fr', allFr);

  // (14) purity
  const a = JSON.stringify(C.table('es', 'tener')), b = JSON.stringify(C.table('es', 'tener'));
  ok(a === b, 'same input, same output');
  ok(C.conjugate('es', 'hablar', 'present').reviewed === false && C.conjugate('es', 'hablar', 'present').status === 'unreviewed', 'a result says unreviewed');
  ok(C.table('fr', 'parler').reviewed === false, 'a table says unreviewed');
  ok(C.status === 'unreviewed', 'the module says unreviewed');
  eq(Object.keys(win).sort(), ['Conjugate'], 'the modules write nothing on window but Conjugate');
  ok(C.conjugate('xx', 'a', 'present').complete === false && C.conjugate('es', 'hablar', 'nope').complete === false, 'a missing pack or tense is incomplete, not a throw');

  // (15) two rules agree
  for (const v of new Set(allEs)) {
    if (v.charAt(0) === '-') continue;
    const pres = forms('es', v, 'present'), sub = forms('es', v, 'subjunctive'), fut = forms('es', v, 'future'), cond = forms('es', v, 'conditional');
    if (!pres[0] || !sub[0]) continue;
    ok(fut[0].slice(0, -1) === cond[0].slice(0, -2), `es ${v}: the conditional stem is the future's (${fut[0]} / ${cond[0]})`);
    const cls = C.classify('es', v)['class'];
    const rec = C.lookup('es', v);
    const spellsOut = cls === 'ar' && /[cgz]$/.test(C.classify('es', v).stem);
    if (/o$/.test(pres[0]) && !spellsOut && !(rec.stems && rec.stems.subjunctive)) {
      const want = pres[0].slice(0, -1) + (cls === 'ar' ? 'e' : 'a');
      ok(sub[0] === want, `es ${v}: the subjunctive comes from the yo form (${pres[0]} → ${sub[0]})`);
    }
  }
  for (const v of new Set(allFr)) {
    if (v.charAt(0) === '-') continue;
    const rec = C.lookup('fr', v);
    const pres = forms('fr', v, 'present'), imp = forms('fr', v, 'imperfect'), sub = forms('fr', v, 'subjunctive');
    const fut = forms('fr', v, 'future'), cond = forms('fr', v, 'conditional');
    if (!pres[0]) continue;
    ok(fut[0].slice(0, -2) === cond[0].slice(0, -3), `fr ${v}: the conditionnel stem is the futur's`);
    const hasImp = rec.stems && rec.stems.imperfect;
    if (!hasImp && /ons$/.test(pres[3])) {
      const stem = pres[3].slice(0, -3), got = imp[0].slice(0, -3);
      ok(got === stem || got === stem.replace(/ç$/, 'c') || got === stem, `fr ${v}: the imparfait stem is the nous stem (${pres[3]} → ${imp[0]})`);
    }
    const exceptional = rec.stems && rec.stems.subjunctive;
    if (!exceptional && rec.forms && !(rec.forms.subjunctive) && /ent$/.test(pres[5])) {
      ok(sub[5].slice(0, -3) === pres[5].slice(0, -3), `fr ${v}: the subjonctif ils stem is the présent's (${pres[5]} → ${sub[5]})`);
    }
  }


  // (16) German and Italian (increment 3). Every form below was typed by the session that wrote the
  // packs, from its own knowledge of the two languages, and NO LANGUAGE TEACHER HAS READ IT: it is
  // a golden table for the teacher to check, not a source. The future, the conditional and the
  // compound tenses are composed here from literal auxiliaries, so they do not borrow the engine's code.
  const DE_AUX = { haben: w('habe hast hat haben habt haben'), sein: w('bin bist ist sind seid sind') };
  const WERDEN = w('werde wirst wird werden werdet werden'), WUERDE = w('würde würdest würde würden würdet würden');
  const compose = (aux, tail) => aux.map((a, i) => `${a} ${Array.isArray(tail) ? tail[i] : tail}`);
  const DE = {
    machen: ['mache machst macht machen macht machen', 'machte machtest machte machten machtet machten', 'mache machest mache machen machet machen', 'haben', 'gemacht'],
    arbeiten: ['arbeite arbeitest arbeitet arbeiten arbeitet arbeiten', 'arbeitete arbeitetest arbeitete arbeiteten arbeitetet arbeiteten', 'arbeite arbeitest arbeite arbeiten arbeitet arbeiten', 'haben', 'gearbeitet'],
    öffnen: ['öffne öffnest öffnet öffnen öffnet öffnen', 'öffnete öffnetest öffnete öffneten öffnetet öffneten', 'öffne öffnest öffne öffnen öffnet öffnen', 'haben', 'geöffnet'],
    reisen: ['reise reist reist reisen reist reisen', 'reiste reistest reiste reisten reistet reisten', 'reise reisest reise reisen reiset reisen', 'sein', 'gereist'],
    sammeln: ['sammle sammelst sammelt sammeln sammelt sammeln', 'sammelte sammeltest sammelte sammelten sammeltet sammelten', 'sammle sammelest sammle sammeln sammelet sammeln', 'haben', 'gesammelt'],
    wandern: ['wandere wanderst wandert wandern wandert wandern', 'wanderte wandertest wanderte wanderten wandertet wanderten', 'wandere wanderest wandere wandern wanderet wandern', 'sein', 'gewandert'],
    studieren: ['studiere studierst studiert studieren studiert studieren', 'studierte studiertest studierte studierten studiertet studierten', 'studiere studierest studiere studieren studieret studieren', 'haben', 'studiert'],
    besuchen: ['besuche besuchst besucht besuchen besucht besuchen', 'besuchte besuchtest besuchte besuchten besuchtet besuchten', 'besuche besuchest besuche besuchen besuchet besuchen', 'haben', 'besucht'],
    fahren: ['fahre fährst fährt fahren fahrt fahren', 'fuhr fuhrst fuhr fuhren fuhrt fuhren', 'fahre fahrest fahre fahren fahret fahren', 'sein', 'gefahren'],
    laufen: ['laufe läufst läuft laufen lauft laufen', 'lief liefst lief liefen lieft liefen', 'laufe laufest laufe laufen laufet laufen', 'sein', 'gelaufen'],
    essen: ['esse isst isst essen esst essen', 'aß aßest aß aßen aßt aßen', 'esse essest esse essen esset essen', 'haben', 'gegessen'],
    sehen: ['sehe siehst sieht sehen seht sehen', 'sah sahst sah sahen saht sahen', 'sehe sehest sehe sehen sehet sehen', 'haben', 'gesehen'],
    lesen: ['lese liest liest lesen lest lesen', 'las lasest las lasen last lasen', 'lese lesest lese lesen leset lesen', 'haben', 'gelesen'],
    geben: ['gebe gibst gibt geben gebt geben', 'gab gabst gab gaben gabt gaben', 'gebe gebest gebe geben gebet geben', 'haben', 'gegeben'],
    finden: ['finde findest findet finden findet finden', 'fand fandest fand fanden fandet fanden', 'finde findest finde finden findet finden', 'haben', 'gefunden'],
    gehen: ['gehe gehst geht gehen geht gehen', 'ging gingst ging gingen gingt gingen', 'gehe gehest gehe gehen gehet gehen', 'sein', 'gegangen'],
    sein: ['bin bist ist sind seid sind', 'war warst war waren wart waren', 'sei seiest sei seien seiet seien', 'sein', 'gewesen'],
    haben: ['habe hast hat haben habt haben', 'hatte hattest hatte hatten hattet hatten', 'habe habest habe haben habet haben', 'haben', 'gehabt'],
    werden: ['werde wirst wird werden werdet werden', 'wurde wurdest wurde wurden wurdet wurden', 'werde werdest werde werden werdet werden', 'sein', 'geworden'],
    können: ['kann kannst kann können könnt können', 'konnte konntest konnte konnten konntet konnten', 'könne könnest könne können könnet können', 'haben', 'gekonnt'],
    wissen: ['weiß weißt weiß wissen wisst wissen', 'wusste wusstest wusste wussten wusstet wussten', 'wisse wissest wisse wissen wisset wissen', 'haben', 'gewusst'],
    bringen: ['bringe bringst bringt bringen bringt bringen', 'brachte brachtest brachte brachten brachtet brachten', 'bringe bringest bringe bringen bringet bringen', 'haben', 'gebracht'],
    verstehen: ['verstehe verstehst versteht verstehen versteht verstehen', 'verstand verstandest verstand verstanden verstandet verstanden', 'verstehe verstehest verstehe verstehen verstehet verstehen', 'haben', 'verstanden']
  };
  for (const [inf, [pres, pret, subj, aux, part]] of Object.entries(DE)) {
    cells('de', inf, 'present', pres); cells('de', inf, 'preterite', pret); cells('de', inf, 'subjunctive', subj);
    eq(forms('de', inf, 'perfect'), compose(DE_AUX[aux], part), `de ${inf} perfect`);
    eq(forms('de', inf, 'future'), compose(WERDEN, inf), `de ${inf} future`);
    eq(forms('de', inf, 'conditional'), compose(WUERDE, inf), `de ${inf} conditional`);
  }
  // separable verbs: the prefix goes last in a finite form, first in the infinitive, between ge- and the stem
  cells('de', 'aufmachen', 'present', 'mache auf | machst auf | macht auf | machen auf | macht auf | machen auf');
  cells('de', 'aufmachen', 'preterite', 'machte auf | machtest auf | machte auf | machten auf | machtet auf | machten auf');
  cells('de', 'aufmachen', 'subjunctive', 'mache auf | machest auf | mache auf | machen auf | machet auf | machen auf');
  eq(forms('de', 'aufmachen', 'perfect'), compose(DE_AUX.haben, 'aufgemacht'), 'de aufmachen perfect');
  eq(forms('de', 'aufmachen', 'future'), compose(WERDEN, 'aufmachen'), 'de aufmachen future');
  cells('de', 'ankommen', 'present', 'komme an | kommst an | kommt an | kommen an | kommt an | kommen an');
  cells('de', 'ankommen', 'preterite', 'kam an | kamst an | kam an | kamen an | kamt an | kamen an');
  eq(forms('de', 'ankommen', 'perfect'), compose(DE_AUX.sein, 'angekommen'), 'de ankommen perfect (sein)');
  cells('de', 'aufstehen', 'present', 'stehe auf | stehst auf | steht auf | stehen auf | steht auf | stehen auf');
  eq(forms('de', 'aufstehen', 'perfect'), compose(DE_AUX.sein, 'aufgestanden'), 'de aufstehen perfect (sein, though stehen takes haben)');
  // AI-60 (review M5): a separable verb's own auxiliary, and an unlisted verb with a known prefix split off its base
  eq(forms('de', 'aufstehen', 'pluperfect')[0], 'war aufgestanden', 'de aufstehen pluperfect (sein)');
  eq(forms('de', 'einschlafen', 'perfect'), compose(DE_AUX.sein, 'eingeschlafen'), 'de einschlafen perfect (sein, though schlafen takes haben)');
  cells('de', 'einschlafen', 'present', 'schlafe ein | schläfst ein | schläft ein | schlafen ein | schlaft ein | schlafen ein');
  eq(forms('de', 'stehen', 'perfect')[0], 'habe gestanden', 'de stehen itself still takes haben');
  eq(forms('de', 'schlafen', 'perfect')[0], 'habe geschlafen', 'de schlafen itself still takes haben');
  eq(C.lookup('de', 'aufstehen').auxiliary, 'sein', 'de lookup gives aufstehen its own auxiliary');
  eq(forms('de', C.merge(C.lookup('de', 'aufstehen'), { forms: {} }), 'perfect')[0], 'bin aufgestanden', 'de a teacher record merged over aufstehen keeps sein');
  eq(forms('de', C.merge(C.lookup('de', 'aufstehen'), { auxiliary: 'haben' }), 'perfect')[0], 'habe aufgestanden', 'de a teacher\'s own auxiliary on a separable verb wins');
  eq(forms('de', 'sich umziehen', 'perfect')[0], 'habe mich umgezogen', 'de a reflexive separable verb keeps haben');
  eq(forms('de', 'umziehen', 'perfect')[0], 'bin umgezogen', 'de umziehen (to move house) takes sein');
  cells('de', 'aufwachen', 'present', 'wache auf | wachst auf | wacht auf | wachen auf | wacht auf | wachen auf');
  cells('de', 'aufwachen', 'perfect', 'bin aufgewacht | bist aufgewacht | ist aufgewacht | sind aufgewacht | seid aufgewacht | sind aufgewacht');
  eq(C.conjugate('de', 'aufwachen', 'present').known, true, 'de aufwachen is known through wachen');
  cells('de', 'abtrocknen', 'present', 'trockne ab | trocknest ab | trocknet ab | trocknen ab | trocknet ab | trocknen ab');
  eq(forms('de', 'abtrocknen', 'perfect')[0], 'habe abgetrocknet', 'de an unlisted separable verb: the prefix before ge-');
  eq(C.conjugate('de', 'abtrocknen', 'present').infinitive, 'abtrocknen', 'de an unlisted separable verb names the whole infinitive');
  eq(C.conjugate('de', 'abtrocknen', 'present').known, false, 'de an unlisted separable verb is still unchecked');
  eq(kinds('de', 'abtrocknen', 'present'), Array(6).fill('assumed'), 'de an unlisted separable verb is assumed');
  eq(forms('de', 'abtrocknen', 'future')[0], 'werde abtrocknen', 'de unlisted separable future keeps the infinitive whole');
  cells('de', 'einsteigen', 'present', 'steige ein | steigst ein | steigt ein | steigen ein | steigt ein | steigen ein');
  eq(forms('de', 'einsteigen', 'perfect')[0], 'bin eingestiegen', 'de einsteigen perfect (steigen is strong, sein)');
  eq(forms('de', 'einsteigen', 'preterite')[0], 'stieg ein', 'de einsteigen preterite');
  eq(forms('de', 'einatmen', 'perfect')[0], 'habe eingeatmet', 'de unlisted separable on a vowel-initial base');
  cells('de', 'ausprobieren', 'present', 'probiere aus | probierst aus | probiert aus | probieren aus | probiert aus | probieren aus');
  eq(forms('de', 'ausprobieren', 'perfect')[0], 'habe ausprobiert', 'de ausprobieren: probieren is a listed -ieren verb');
  eq(forms('de', 'mitbringen', 'perfect')[0], 'habe mitgebracht', 'de mitbringen unchanged');
  // a word that only looks prefixed is not split: no vowel left in the base's stem, a listed exception, um-/wieder-, -ieren
  eq(forms('de', 'zupfen', 'present')[0], 'zupfe', 'de zupfen is not zu- + pfen');
  eq(forms('de', 'angeln', 'present')[0], 'angle', 'de angeln is not an- + geln');
  eq(forms('de', 'hindern', 'present')[0], 'hindere', 'de hindern is not hin- + dern');
  eq(forms('de', 'einigen', 'present')[0], 'einige', 'de einigen is not ein- + igen');
  eq(forms('de', 'umarmen', 'present')[0], 'umarme', 'de umarmen is not split (um- is not guessed)');
  eq(forms('de', 'analysieren', 'present')[0], 'analysiere', 'de analysieren is not an- + alysieren');
  eq(forms('de', 'annoncieren', 'present')[0], 'annonciere', 'de annoncieren is not an- + noncieren');
  cells('de', 'ansehen', 'present', 'sehe an | siehst an | sieht an | sehen an | seht an | sehen an');
  eq(forms('de', 'einkaufen', 'perfect')[0], 'habe eingekauft', 'de einkaufen perfect');
  eq(forms('de', 'zurückkommen', 'perfect')[2], 'ist zurückgekommen', 'de zurückkommen perfect');
  eq(C.conjugate('de', 'aufmachen', 'present', { pronouns: true }).forms[0], 'ich mache auf', 'de separable with subject');
  eq(C.conjugate('de', 'aufmachen', 'present').infinitive, 'aufmachen', 'de separable names the whole infinitive');
  eq(forms('de', 'bekommen', 'perfect')[0], 'habe bekommen', 'de bekommen is not split (be- is not separable)');
  eq(forms('de', 'ankern', 'present')[0], 'ankere', 'de ankern is not an- + kern: a prefix splits only off a verb the pack knows');
  eq(C.languages().find((l) => l.id === 'de').persons[5], 'sie / Sie', 'de the plural and the formal you share a slot');
  eq(C.conjugate('de', 'aufmachen', 'present').known, true, 'de aufmachen is known through machen');
  eq(C.conjugate('de', 'aufmachen', 'present').notes[0].kind, 'regular', 'de aufmachen notes regular');
  eq(C.conjugate('de', 'ankommen', 'present').notes[0].kind, 'regular', 'de ankommen notes regular (kommen is regular in the present)');
  eq(C.conjugate('de', 'ankommen', 'preterite').notes[0].kind, 'irregular', 'de ankommen notes kommen\'s irregular preterite');
  // an unlisted verb is accepted as regular and marked unchecked (P19-7); a reflexive one is refused
  eq(forms('de', 'basteln', 'present'), w('bastle bastelst bastelt basteln bastelt basteln'), 'de unlisted -eln verb');
  eq(C.conjugate('de', 'basteln', 'present').known, false, 'de unlisted verb is not known');
  eq(kinds('de', 'basteln', 'perfect'), Array(6).fill('assumed'), 'de unlisted verb is assumed');
  const dmatch = (t, e) => C.match(t, e, { lang: 'de' }).verdict;
  // reflexive verbs (the pronoun follows the finite verb; goldens typed by the session, the teacher's to check)
  cells('de', 'sich waschen', 'present', 'wasche mich | wäschst dich | wäscht sich | waschen uns | wascht euch | waschen sich');
  cells('de', 'sich waschen', 'perfect', 'habe mich gewaschen | hast dich gewaschen | hat sich gewaschen | haben uns gewaschen | habt euch gewaschen | haben sich gewaschen');
  cells('de', 'sich waschen', 'future', 'werde mich waschen | wirst dich waschen | wird sich waschen | werden uns waschen | werdet euch waschen | werden sich waschen');
  cells('de', 'sich anziehen', 'present', 'ziehe mich an | ziehst dich an | zieht sich an | ziehen uns an | zieht euch an | ziehen sich an');
  cells('de', 'sich anziehen', 'perfect', 'habe mich angezogen | hast dich angezogen | hat sich angezogen | haben uns angezogen | habt euch angezogen | haben sich angezogen');
  eq(forms('de', 'sich freuen', 'present', { pronouns: true })[0], 'ich freue mich', 'de reflexive with a subject');
  eq(C.conjugate('de', 'sich waschen', 'present').reflexive, true, 'de reflexive is flagged');
  eq(C.classify('de', 'sich waschen'), { 'class': 'en', stem: 'wasch', reflexive: true, base: 'waschen' }, 'classify sich waschen');
  eq(dmatch('wasche', 'wasche mich'), 'close', 'de a missing reflexive pronoun is close');
  // matching: ü typed as u (P19-8), ß typed as ss, a missing umlaut, the pronoun
  const dm = (t, e) => C.match(t, e, { lang: 'de' });
  eq([dm('uber', 'über').verdict === 'correct' ? 'close' : 'x', dm('fahrt', 'fährt').verdict, dm('ich mache', 'mache').verdict, dm('isst', 'isst').verdict], ['close', 'close', 'close', 'correct'], 'de match verdicts (ü is handled below)');
  eq(dm('uben', 'üben'), { verdict: 'correct', reason: 'diaeresis', expected: 'üben' }, 'de ü typed as u is correct, and the ü form is returned');
  eq(dm('weiss', 'weiß'), { verdict: 'close', reason: 'eszett', expected: 'weiß' }, 'de ss for ß is close');
  eq(dm('weis', 'weiß').verdict, 'wrong', 'de a missing s for ß is wrong');
  eq(dm('du isst', 'isst').verdict, 'close', 'de pronoun');

  const IT_AUX = { avere: w('ho hai ha abbiamo avete hanno'), essere: w('sono sei è siamo siete sono') };
  const itPerf = (aux, part) => IT_AUX[aux].map((a, i) => `${a} ${aux === 'essere' && i >= 3 ? part.replace(/o$/, 'i') : part}`);
  const IT = {
    parlare: ['parlo parli parla parliamo parlate parlano', 'parlavo parlavi parlava parlavamo parlavate parlavano', 'parlerò parlerai parlerà parleremo parlerete parleranno', 'parlerei parleresti parlerebbe parleremmo parlereste parlerebbero', 'parli parli parli parliamo parliate parlino', 'avere', 'parlato'],
    vendere: ['vendo vendi vende vendiamo vendete vendono', 'vendevo vendevi vendeva vendevamo vendevate vendevano', 'venderò venderai venderà venderemo venderete venderanno', 'venderei venderesti venderebbe venderemmo vendereste venderebbero', 'venda venda venda vendiamo vendiate vendano', 'avere', 'venduto'],
    dormire: ['dormo dormi dorme dormiamo dormite dormono', 'dormivo dormivi dormiva dormivamo dormivate dormivano', 'dormirò dormirai dormirà dormiremo dormirete dormiranno', 'dormirei dormiresti dormirebbe dormiremmo dormireste dormirebbero', 'dorma dorma dorma dormiamo dormiate dormano', 'avere', 'dormito'],
    finire: ['finisco finisci finisce finiamo finite finiscono', 'finivo finivi finiva finivamo finivate finivano', 'finirò finirai finirà finiremo finirete finiranno', 'finirei finiresti finirebbe finiremmo finireste finirebbero', 'finisca finisca finisca finiamo finiate finiscano', 'avere', 'finito'],
    mangiare: ['mangio mangi mangia mangiamo mangiate mangiano', 'mangiavo mangiavi mangiava mangiavamo mangiavate mangiavano', 'mangerò mangerai mangerà mangeremo mangerete mangeranno', 'mangerei mangeresti mangerebbe mangeremmo mangereste mangerebbero', 'mangi mangi mangi mangiamo mangiate mangino', 'avere', 'mangiato'],
    cominciare: ['comincio cominci comincia cominciamo cominciate cominciano', 'cominciavo cominciavi cominciava cominciavamo cominciavate cominciavano', 'comincerò comincerai comincerà cominceremo comincerete cominceranno', 'comincerei cominceresti comincerebbe cominceremmo comincereste comincerebbero', 'cominci cominci cominci cominciamo cominciate comincino', 'avere', 'cominciato'],
    cercare: ['cerco cerchi cerca cerchiamo cercate cercano', 'cercavo cercavi cercava cercavamo cercavate cercavano', 'cercherò cercherai cercherà cercheremo cercherete cercheranno', 'cercherei cercheresti cercherebbe cercheremmo cerchereste cercherebbero', 'cerchi cerchi cerchi cerchiamo cerchiate cerchino', 'avere', 'cercato'],
    pagare: ['pago paghi paga paghiamo pagate pagano', 'pagavo pagavi pagava pagavamo pagavate pagavano', 'pagherò pagherai pagherà pagheremo pagherete pagheranno', 'pagherei pagheresti pagherebbe pagheremmo paghereste pagherebbero', 'paghi paghi paghi paghiamo paghiate paghino', 'avere', 'pagato'],
    studiare: ['studio studi studia studiamo studiate studiano', 'studiavo studiavi studiava studiavamo studiavate studiavano', 'studierò studierai studierà studieremo studierete studieranno', 'studierei studieresti studierebbe studieremmo studiereste studierebbero', 'studi studi studi studiamo studiate studino', 'avere', 'studiato'],
    essere: ['sono sei è siamo siete sono', 'ero eri era eravamo eravate erano', 'sarò sarai sarà saremo sarete saranno', 'sarei saresti sarebbe saremmo sareste sarebbero', 'sia sia sia siamo siate siano', 'essere', 'stato'],
    avere: ['ho hai ha abbiamo avete hanno', 'avevo avevi aveva avevamo avevate avevano', 'avrò avrai avrà avremo avrete avranno', 'avrei avresti avrebbe avremmo avreste avrebbero', 'abbia abbia abbia abbiamo abbiate abbiano', 'avere', 'avuto'],
    andare: ['vado vai va andiamo andate vanno', 'andavo andavi andava andavamo andavate andavano', 'andrò andrai andrà andremo andrete andranno', 'andrei andresti andrebbe andremmo andreste andrebbero', 'vada vada vada andiamo andiate vadano', 'essere', 'andato'],
    fare: ['faccio fai fa facciamo fate fanno', 'facevo facevi faceva facevamo facevate facevano', 'farò farai farà faremo farete faranno', 'farei faresti farebbe faremmo fareste farebbero', 'faccia faccia faccia facciamo facciate facciano', 'avere', 'fatto'],
    venire: ['vengo vieni viene veniamo venite vengono', 'venivo venivi veniva venivamo venivate venivano', 'verrò verrai verrà verremo verrete verranno', 'verrei verresti verrebbe verremmo verreste verrebbero', 'venga venga venga veniamo veniate vengano', 'essere', 'venuto'],
    potere: ['posso puoi può possiamo potete possono', 'potevo potevi poteva potevamo potevate potevano', 'potrò potrai potrà potremo potrete potranno', 'potrei potresti potrebbe potremmo potreste potrebbero', 'possa possa possa possiamo possiate possano', 'avere', 'potuto'],
    dire: ['dico dici dice diciamo dite dicono', 'dicevo dicevi diceva dicevamo dicevate dicevano', 'dirò dirai dirà diremo direte diranno', 'direi diresti direbbe diremmo direste direbbero', 'dica dica dica diciamo diciate dicano', 'avere', 'detto'],
    bere: ['bevo bevi beve beviamo bevete bevono', 'bevevo bevevi beveva bevevamo bevevate bevevano', 'berrò berrai berrà berremo berrete berranno', 'berrei berresti berrebbe berremmo berreste berrebbero', 'beva beva beva beviamo beviate bevano', 'avere', 'bevuto'],
    uscire: ['esco esci esce usciamo uscite escono', 'uscivo uscivi usciva uscivamo uscivate uscivano', 'uscirò uscirai uscirà usciremo uscirete usciranno', 'uscirei usciresti uscirebbe usciremmo uscireste uscirebbero', 'esca esca esca usciamo usciate escano', 'essere', 'uscito'],
    aprire: ['apro apri apre apriamo aprite aprono', 'aprivo aprivi apriva aprivamo aprivate aprivano', 'aprirò aprirai aprirà apriremo aprirete apriranno', 'aprirei apriresti aprirebbe apriremmo aprireste aprirebbero', 'apra apra apra apriamo apriate aprano', 'avere', 'aperto']
  };
  for (const [inf, [pres, imp, fut, cond, subj, aux, part]] of Object.entries(IT)) {
    cells('it', inf, 'present', pres); cells('it', inf, 'imperfect', imp); cells('it', inf, 'future', fut);
    cells('it', inf, 'conditional', cond); cells('it', inf, 'subjunctive', subj);
    eq(forms('it', inf, 'passato-prossimo'), itPerf(aux, part), `it ${inf} passato prossimo`);
  }
  eq(C.conjugate('it', 'andare', 'passato-prossimo').notes.map((n) => n.kind), Array(6).fill('agreement'), 'it essere notes agreement');
  eq(C.conjugate('it', 'parlare', 'passato-prossimo').notes.map((n) => n.kind), Array(6).fill('regular'), 'it avere notes regular');
  eq(kinds('it', 'cercare', 'present'), ['regular', 'spelling', 'regular', 'spelling', 'regular', 'regular'], 'it cercare notes the h');
  eq(kinds('it', 'zompare', 'present'), Array(6).fill('assumed'), 'it unlisted verb is assumed');
  eq(forms('it', 'zompare', 'present'), w('zompo zompi zompa zompiamo zompate zompano'), 'it unlisted -are verb is regular');
  eq(forms('it', 'pulire', 'present')[0], 'pulisco', 'it pulire carries the -isc- flag');
  eq(forms('it', 'servire', 'present')[0], 'servo', 'it servire does not');
  eq(C.classify('it', 'lavarsi'), { 'class': 'are', stem: 'lav', reflexive: true, base: 'lavare' }, 'classify lavarsi');
  cells('it', 'lavarsi', 'present', 'mi lavo | ti lavi | si lava | ci laviamo | vi lavate | si lavano');
  cells('it', 'lavarsi', 'passato-prossimo', 'mi sono lavato | ti sei lavato | si è lavato | ci siamo lavati | vi siete lavati | si sono lavati');
  cells('it', 'lavarsi', 'future', 'mi laverò | ti laverai | si laverà | ci laveremo | vi laverete | si laveranno');
  cells('it', 'mettersi', 'present', 'mi metto | ti metti | si mette | ci mettiamo | vi mettete | si mettono');
  cells('it', 'vestirsi', 'present', 'mi vesto | ti vesti | si veste | ci vestiamo | vi vestite | si vestono');
  eq(C.conjugate('it', 'alzarsi', 'passato-prossimo', { pronouns: true }).forms[3], 'noi ci siamo alzati', 'it reflexive with a subject');
  eq(C.match('lavo', 'mi lavo', { lang: 'it' }).verdict, 'close', 'it a missing reflexive pronoun is close');
  eq(C.conjugate('it', 'parlare', 'present', { pronouns: true }).forms[2], 'lui parla', 'it subject');
  eq(C.match('perche', 'perché', { lang: 'it' }).verdict, 'close', 'it accent is close');
  eq(C.match('e', 'è', { lang: 'it' }).verdict, 'close', 'it è without the accent is close');

  // Latin: the six active indicative tenses, by principal parts. Macrons are the least certain part of this table.
  const LA = {
    amare: ['amō amās amat amāmus amātis amant', 'amābam amābās amābat amābāmus amābātis amābant', 'amābō amābis amābit amābimus amābitis amābunt', 'amāvī amāvistī amāvit amāvimus amāvistis amāvērunt', 'amāveram amāverās amāverat amāverāmus amāverātis amāverant', 'amāverō amāveris amāverit amāverimus amāveritis amāverint'],
    monere: ['moneō monēs monet monēmus monētis monent', 'monēbam monēbās monēbat monēbāmus monēbātis monēbant', 'monēbō monēbis monēbit monēbimus monēbitis monēbunt', 'monuī monuistī monuit monuimus monuistis monuērunt', 'monueram monuerās monuerat monuerāmus monuerātis monuerant', 'monuerō monueris monuerit monuerimus monueritis monuerint'],
    regere: ['regō regis regit regimus regitis regunt', 'regēbam regēbās regēbat regēbāmus regēbātis regēbant', 'regam regēs reget regēmus regētis regent', 'rēxī rēxistī rēxit rēximus rēxistis rēxērunt', 'rēxeram rēxerās rēxerat rēxerāmus rēxerātis rēxerant', 'rēxerō rēxeris rēxerit rēxerimus rēxeritis rēxerint'],
    capere: ['capiō capis capit capimus capitis capiunt', 'capiēbam capiēbās capiēbat capiēbāmus capiēbātis capiēbant', 'capiam capiēs capiet capiēmus capiētis capient', 'cēpī cēpistī cēpit cēpimus cēpistis cēpērunt', 'cēperam cēperās cēperat cēperāmus cēperātis cēperant', 'cēperō cēperis cēperit cēperimus cēperitis cēperint'],
    audire: ['audiō audīs audit audīmus audītis audiunt', 'audiēbam audiēbās audiēbat audiēbāmus audiēbātis audiēbant', 'audiam audiēs audiet audiēmus audiētis audient', 'audīvī audīvistī audīvit audīvimus audīvistis audīvērunt', 'audīveram audīverās audīverat audīverāmus audīverātis audīverant', 'audīverō audīveris audīverit audīverimus audīveritis audīverint'],
    dicere: ['dīcō dīcis dīcit dīcimus dīcitis dīcunt', 'dīcēbam dīcēbās dīcēbat dīcēbāmus dīcēbātis dīcēbant', 'dīcam dīcēs dīcet dīcēmus dīcētis dīcent', 'dīxī dīxistī dīxit dīximus dīxistis dīxērunt', 'dīxeram dīxerās dīxerat dīxerāmus dīxerātis dīxerant', 'dīxerō dīxeris dīxerit dīxerimus dīxeritis dīxerint'],
    esse: ['sum es est sumus estis sunt', 'eram erās erat erāmus erātis erant', 'erō eris erit erimus eritis erunt', 'fuī fuistī fuit fuimus fuistis fuērunt', 'fueram fuerās fuerat fuerāmus fuerātis fuerant', 'fuerō fueris fuerit fuerimus fueritis fuerint'],
    posse: ['possum potes potest possumus potestis possunt', 'poteram poterās poterat poterāmus poterātis poterant', 'poterō poteris poterit poterimus poteritis poterunt', 'potuī potuistī potuit potuimus potuistis potuērunt', 'potueram potuerās potuerat potuerāmus potuerātis potuerant', 'potuerō potueris potuerit potuerimus potueritis potuerint'],
    ire: ['eō īs it īmus ītis eunt', 'ībam ībās ībat ībāmus ībātis ībant', 'ībō ībis ībit ībimus ībitis ībunt', 'iī īstī iit iimus īstis iērunt', 'ieram ierās ierat ierāmus ierātis ierant', 'ierō ieris ierit ierimus ieritis ierint'],
    dare: ['dō dās dat damus datis dant', 'dabam dabās dabat dabāmus dabātis dabant', 'dabō dabis dabit dabimus dabitis dabunt', 'dedī dedistī dedit dedimus dedistis dedērunt', 'dederam dederās dederat dederāmus dederātis dederant', 'dederō dederis dederit dederimus dederitis dederint'],
    videre: ['videō vidēs videt vidēmus vidētis vident', 'vidēbam vidēbās vidēbat vidēbāmus vidēbātis vidēbant', 'vidēbō vidēbis vidēbit vidēbimus vidēbitis vidēbunt', 'vīdī vīdistī vīdit vīdimus vīdistis vīdērunt', 'vīderam vīderās vīderat vīderāmus vīderātis vīderant', 'vīderō vīderis vīderit vīderimus vīderitis vīderint'],
    scribere: ['scrībō scrībis scrībit scrībimus scrībitis scrībunt', 'scrībēbam scrībēbās scrībēbat scrībēbāmus scrībēbātis scrībēbant', 'scrībam scrībēs scrībet scrībēmus scrībētis scrībent', 'scrīpsī scrīpsistī scrīpsit scrīpsimus scrīpsistis scrīpsērunt', 'scrīpseram scrīpserās scrīpserat scrīpserāmus scrīpserātis scrīpserant', 'scrīpserō scrīpseris scrīpserit scrīpserimus scrīpseritis scrīpserint'],
    venire: ['veniō venīs venit venīmus venītis veniunt', 'veniēbam veniēbās veniēbat veniēbāmus veniēbātis veniēbant', 'veniam veniēs veniet veniēmus veniētis venient', 'vēnī vēnistī vēnit vēnimus vēnistis vēnērunt', 'vēneram vēnerās vēnerat vēnerāmus vēnerātis vēnerant', 'vēnerō vēneris vēnerit vēnerimus vēneritis vēnerint']
  };
  for (const [inf, rows] of Object.entries(LA)) ['present', 'imperfect', 'future', 'perfect', 'pluperfect', 'future-perfect'].forEach((t, i) => cells('la', inf, t, rows[i]));
  eq(forms('la', 'amāre', 'present'), w('amō amās amat amāmus amātis amant'), 'la a macron on the infinitive is read');
  eq(forms('la', 'audīre', 'present')[1], 'audīs', 'la a macron on a fourth-conjugation infinitive is read');
  eq(forms('la', 'zonare', 'perfect'), w('zonāvī zonāvistī zonāvit zonāvimus zonāvistis zonāvērunt'), 'la an unlisted -are verb guesses -āvī');
  eq(kinds('la', 'zonare', 'perfect'), Array(6).fill('assumed'), 'la and is marked unchecked');
  eq(C.match('amo', 'amō', { lang: 'la' }).verdict, 'close', 'la a missing macron is close');
  eq(C.match('ego amo', 'amō', { lang: 'la' }).verdict, 'close', 'la a pronoun is close');

  // the pack, per language
  for (const lang of ['de', 'it', 'la']) {
    const L = C.languages().find((l) => l.id === lang);
    eq(L.tenses.length, 6, `${lang} declares six tenses`);
    ok(L.reviewed === false && L.status === 'unreviewed', `${lang} is unreviewed`);
    ok(read(`_shared/conjugate-${lang}.js`).length < 24 * 1024, `${lang} pack is under 24 KB`);
    ok(/NOTHING HERE HAS BEEN READ BY A LANGUAGE TEACHER/.test(read(`_shared/conjugate-${lang}.js`)), `${lang} pack says unreviewed in its header`);
    const names = [...read(`_shared/conjugate-${lang}.js`).matchAll(/\brec\('([^']+)'/g)].map((x) => x[1]);
    const seen = new Set();
    for (const n of names) { if (lang === 'it' && ['dormire', 'aprire', 'offrire', 'partire'].includes(n)) continue; ok(!seen.has(n), `${lang}: ${n} is declared twice`); seen.add(n); }
    const inv = C.inventory(lang), ids = L.tenses.concat(L.extraTenses).map((t) => t.id);
    ok(inv.length >= (lang === 'la' ? 55 : 70), `${lang} has a real inventory (${inv.length})`);
    for (const v of inv) {
      const rec = C.lookup(lang, v);
      if (rec) eq(C.validate(lang, rec), [], `${lang} ${v} validates`);
      if (lang !== 'la') ok(!!C.participle(lang, v), `${lang} ${v}: has a participle`);
      for (const t of ids) {
        const r = C.conjugate(lang, v, t);
        if (r.problem === 'not built for a reflexive verb' || r.problem === 'only for a reflexive verb') continue;
        // a Latin verb with no fourth part has no perfect passive in the pack, so the cell is empty rather than guessed
        if (lang === 'la' && /passive$/.test(t) && /^(?:perfect|pluperfect|future-perfect)-/.test(t) && !r.forms.some(Boolean)) continue;
        ok(r.complete && r.known, `${lang} ${v} ${t}: complete and known`);
        r.forms.forEach((f, i) => { if (r.notes.some((n) => n.slot === i && n.kind === 'defective')) return; ok(f && lowerOk(f), `${lang} ${v} ${t} slot ${i}: lowercase NFC, not empty (${f})`); });
      }
    }
  }
  // two rules agree: the conditional is the future's stem with its own ending
  for (const v of C.inventory('it')) {
    const fut = forms('it', v, 'future'), cond = forms('it', v, 'conditional');
    ok(fut[0].slice(0, -1) === cond[0].slice(0, -2), `it ${v}: the condizionale stem is the futuro's (${fut[0]} / ${cond[0]})`);
  }
  // and the German future and conditional end in the infinitive
  for (const v of C.inventory('de')) ok(forms('de', v, 'future')[0].endsWith(' ' + v.replace(/^sich (?:\(dat\.\) )?/, '')) && forms('de', v, 'conditional')[0].endsWith(' ' + v.replace(/^sich (?:\(dat\.\) )?/, '')), `de ${v}: the future and conditional end in the infinitive`);

  // the six declared tenses are what Devon asked for ("The six", 2026-10-07)
  eq(C.languages().find((l) => l.id === 'es').tenses.map((t) => t.id), ['present', 'preterite', 'imperfect', 'future', 'conditional', 'subjunctive'], 'Spanish tense ids');
  eq(C.languages().find((l) => l.id === 'fr').tenses.map((t) => t.id), ['present', 'passe-compose', 'imperfect', 'future', 'conditional', 'subjunctive'], 'French tense ids');
  eq(C.languages().find((l) => l.id === 'de').tenses.map((t) => t.id), ['present', 'perfect', 'preterite', 'future', 'conditional', 'subjunctive'], 'German tense ids');
  eq(C.languages().find((l) => l.id === 'it').tenses.map((t) => t.id), ['present', 'passato-prossimo', 'imperfect', 'future', 'conditional', 'subjunctive'], 'Italian tense ids');
  eq(C.languages().map((l) => l.id), ['es', 'de', 'it', 'la', 'fr'], 'languages come in Devon\'s order (Spanish, German, Italian, Latin, French)');
  eq(C.languages().find((l) => l.id === 'la').tenses.map((t) => t.id), ['present', 'imperfect', 'future', 'perfect', 'pluperfect', 'future-perfect'], 'Latin tense ids');
  ok(C.languages().find((l) => l.id === 'es').persons.length === 6 && C.languages().find((l) => l.id === 'fr').persons[4] === 'vous', 'six persons, vosotros shown');


  // ---- AI-27 P3e: pronouns joined to commands and infinitives, negative commands, compound subjunctives and the
  // pluperfect, German dative reflexives and Konjunktiv II, the ge- rule, Latin's perfect passive and imperative.
  // Every literal below was typed from the author's own knowledge of the language, never read off the engine; a form the
  // author was not sure of is not here and not in the pack (the sheet lists those for the teacher).
  const sx = (a, b, c, d, e, f) => [a, b, c, d, e, f];
  const cmd = (lang, v, t, want, msg) => eq(forms(lang, v, t), want, `${lang} ${v} ${t}${msg ? ' ' + msg : ''}`);
  // Spanish: a reflexive command and infinitive
  cmd('es', 'levantarse', 'command', sx('', 'levántate', 'levántese', 'levantémonos', 'levantaos', 'levántense'));
  cmd('es', 'lavarse', 'command', sx('', 'lávate', 'lávese', 'lavémonos', 'lavaos', 'lávense'));
  cmd('es', 'sentarse', 'command', sx('', 'siéntate', 'siéntese', 'sentémonos', 'sentaos', 'siéntense'));
  cmd('es', 'dormirse', 'command', sx('', 'duérmete', 'duérmase', 'durmámonos', 'dormíos', 'duérmanse'));
  cmd('es', 'vestirse', 'command', sx('', 'vístete', 'vístase', 'vistámonos', 'vestíos', 'vístanse'));
  cmd('es', 'ponerse', 'command', sx('', 'ponte', 'póngase', 'pongámonos', 'poneos', 'pónganse'));
  cmd('es', 'irse', 'command', sx('', 'vete', 'váyase', 'vámonos', 'idos', 'váyanse'));
  eq(C.conjugate('es', 'irse', 'command').alts[3], ['vayámonos'], 'es irse: the second nosotros command');
  cmd('es', 'reírse', 'command', sx('', 'ríete', 'ríase', 'riámonos', 'reíos', 'ríanse'));
  cmd('es', 'quedarse', 'command', sx('', 'quédate', 'quédese', 'quedémonos', 'quedaos', 'quédense'));
  cmd('es', 'levantarse', 'infinitive-pronoun', sx('levantarme', 'levantarte', 'levantarse', 'levantarnos', 'levantaros', 'levantarse'));
  cmd('es', 'irse', 'infinitive-pronoun', sx('irme', 'irte', 'irse', 'irnos', 'iros', 'irse'));
  cmd('es', 'reírse', 'infinitive-pronoun', sx('reírme', 'reírte', 'reírse', 'reírnos', 'reíros', 'reírse'));
  cmd('es', 'hablar', 'command', sx('', 'habla', 'hable', 'hablemos', 'hablad', 'hablen'), '(a verb with no pronoun is as it was)');
  eq(C.conjugate('es', 'hablar', 'infinitive-pronoun').problem, 'only for a reflexive verb', 'es: the infinitive with a pronoun is for a reflexive verb');
  ok(!C.languages().find((l) => l.id === 'es').extraTenses.some((t) => /negative/.test(t.id)), 'es: no negative command (Devon\'s S1)');
  ok(!C.languages().find((l) => l.id === 'it').extraTenses.some((t) => /negative/.test(t.id)), 'it: no negative command (Devon\'s I4)');
  // Spanish: the pluperfect and the compound subjunctives
  cmd('es', 'hablar', 'pluperfect', w('había hablado | habías hablado | había hablado | habíamos hablado | habíais hablado | habían hablado'));
  cmd('es', 'hacer', 'pluperfect', w('había hecho | habías hecho | había hecho | habíamos hecho | habíais hecho | habían hecho'));
  cmd('es', 'hablar', 'present-perfect-subjunctive', w('haya hablado | hayas hablado | haya hablado | hayamos hablado | hayáis hablado | hayan hablado'));
  cmd('es', 'ver', 'present-perfect-subjunctive', w('haya visto | hayas visto | haya visto | hayamos visto | hayáis visto | hayan visto'));
  cmd('es', 'hablar', 'pluperfect-subjunctive', w('hubiera hablado | hubieras hablado | hubiera hablado | hubiéramos hablado | hubierais hablado | hubieran hablado'));
  cmd('es', 'escribir', 'pluperfect-subjunctive', w('hubiera escrito | hubieras escrito | hubiera escrito | hubiéramos escrito | hubierais escrito | hubieran escrito'));
  cmd('es', 'levantarse', 'pluperfect', w('me había levantado | te habías levantado | se había levantado | nos habíamos levantado | os habíais levantado | se habían levantado'));
  cmd('es', 'levantarse', 'pluperfect-subjunctive', w('me hubiera levantado | te hubieras levantado | se hubiera levantado | nos hubiéramos levantado | os hubierais levantado | se hubieran levantado'));

  // French: -toi / -nous / -vous, the negative command, the plus-que-parfait and the passé du subjonctif
  cmd('fr', 'se lever', 'command', sx('', 'lève-toi', '', 'levons-nous', 'levez-vous', ''));
  cmd('fr', 'se dépêcher', 'command', sx('', 'dépêche-toi', '', 'dépêchons-nous', 'dépêchez-vous', ''));
  cmd('fr', "s'appeler", 'command', sx('', 'appelle-toi', '', 'appelons-nous', 'appelez-vous', ''));
  cmd('fr', 'se lever', 'negative-command', sx('', 'ne te lève pas', '', 'ne nous levons pas', 'ne vous levez pas', ''));
  cmd('fr', "s'appeler", 'negative-command', sx('', "ne t'appelle pas", '', 'ne nous appelons pas', 'ne vous appelez pas', ''));
  cmd('fr', 'parler', 'negative-command', sx('', 'ne parle pas', '', 'ne parlons pas', 'ne parlez pas', ''));
  cmd('fr', 'aimer', 'negative-command', sx('', "n'aime pas", '', "n'aimons pas", "n'aimez pas", ''));
  cmd('fr', 'finir', 'negative-command', sx('', 'ne finis pas', '', 'ne finissons pas', 'ne finissez pas', ''));
  cmd('fr', 'être', 'negative-command', sx('', 'ne sois pas', '', 'ne soyons pas', 'ne soyez pas', ''));
  cmd('fr', 'avoir', 'negative-command', sx('', "n'aie pas", '', "n'ayons pas", "n'ayez pas", ''));
  cmd('fr', 'manger', 'negative-command', sx('', 'ne mange pas', '', 'ne mangeons pas', 'ne mangez pas', ''));
  cmd('fr', 'parler', 'command', sx('', 'parle', '', 'parlons', 'parlez', ''), '(a verb with no pronoun is as it was)');
  cmd('fr', 'parler', 'pluperfect', w('avais parlé | avais parlé | avait parlé | avions parlé | aviez parlé | avaient parlé'));
  cmd('fr', 'faire', 'pluperfect', w('avais fait | avais fait | avait fait | avions fait | aviez fait | avaient fait'));
  cmd('fr', 'aller', 'pluperfect', w('étais allé | étais allé | était allé | étions allé | étiez allé | étaient allé'));
  cmd('fr', 'se lever', 'pluperfect', w("m'étais levé | t'étais levé | s'était levé | nous étions levé | vous étiez levé | s'étaient levé"));
  cmd('fr', 'parler', 'past-subjunctive', w('aie parlé | aies parlé | ait parlé | ayons parlé | ayez parlé | aient parlé'));
  cmd('fr', 'faire', 'past-subjunctive', w('aie fait | aies fait | ait fait | ayons fait | ayez fait | aient fait'));
  cmd('fr', 'aller', 'past-subjunctive', w('sois allé | sois allé | soit allé | soyons allé | soyez allé | soient allé'));
  cmd('fr', 'se lever', 'past-subjunctive', w('me sois levé | te sois levé | se soit levé | nous soyons levé | vous soyez levé | se soient levé'));
  eq(forms('fr', 'parler', 'pluperfect', { pronouns: true }), w("j'avais parlé | tu avais parlé | il avait parlé | nous avions parlé | vous aviez parlé | ils avaient parlé"), 'fr parler pluperfect with subject pronouns');
  eq(C.match('lève toi', 'lève-toi', { lang: 'fr' }).verdict, 'close', 'fr: lève toi for lève-toi is close');
  eq(C.match('ne aime pas', "n'aime pas", { lang: 'fr' }).verdict, 'close', "fr: ne aime for n'aime is close");

  // Italian: -ti / -ci / -vi, si before Lei and Loro, the infinitive with its pronoun, the compound tenses
  cmd('it', 'lavarsi', 'command', sx('', 'lavati', 'si lavi', 'laviamoci', 'lavatevi', 'si lavino'));
  cmd('it', 'vestirsi', 'command', sx('', 'vestiti', 'si vesta', 'vestiamoci', 'vestitevi', 'si vestano'));
  cmd('it', 'mettersi', 'command', sx('', 'mettiti', 'si metta', 'mettiamoci', 'mettetevi', 'si mettano'));
  cmd('it', 'alzarsi', 'command', sx('', 'alzati', 'si alzi', 'alziamoci', 'alzatevi', 'si alzino'));
  cmd('it', 'farsi', 'command', sx('', 'fatti', 'si faccia', 'facciamoci', 'fatevi', 'si facciano'));
  cmd('it', 'lavarsi', 'infinitive-pronoun', sx('lavarmi', 'lavarti', 'lavarsi', 'lavarci', 'lavarvi', 'lavarsi'));
  cmd('it', 'mettersi', 'infinitive-pronoun', sx('mettermi', 'metterti', 'mettersi', 'metterci', 'mettervi', 'mettersi'));
  cmd('it', 'vestirsi', 'infinitive-pronoun', sx('vestirmi', 'vestirti', 'vestirsi', 'vestirci', 'vestirvi', 'vestirsi'));
  cmd('it', 'parlare', 'command', sx('', 'parla', 'parli', 'parliamo', 'parlate', 'parlino'), '(a verb with no pronoun is as it was)');
  cmd('it', 'parlare', 'pluperfect', w('avevo parlato | avevi parlato | aveva parlato | avevamo parlato | avevate parlato | avevano parlato'));
  cmd('it', 'andare', 'pluperfect', w('ero andato | eri andato | era andato | eravamo andati | eravate andati | erano andati'));
  cmd('it', 'lavarsi', 'pluperfect', w('mi ero lavato | ti eri lavato | si era lavato | ci eravamo lavati | vi eravate lavati | si erano lavati'));
  cmd('it', 'parlare', 'past-subjunctive', w('abbia parlato | abbia parlato | abbia parlato | abbiamo parlato | abbiate parlato | abbiano parlato'));
  cmd('it', 'andare', 'past-subjunctive', w('sia andato | sia andato | sia andato | siamo andati | siate andati | siano andati'));
  cmd('it', 'parlare', 'pluperfect-subjunctive', w('avessi parlato | avessi parlato | avesse parlato | avessimo parlato | aveste parlato | avessero parlato'));
  cmd('it', 'andare', 'pluperfect-subjunctive', w('fossi andato | fossi andato | fosse andato | fossimo andati | foste andati | fossero andati'));
  cmd('it', 'fare', 'pluperfect-subjunctive', w('avessi fatto | avessi fatto | avesse fatto | avessimo fatto | aveste fatto | avessero fatto'));

  // German: Konjunktiv II proper
  cmd('de', 'sein', 'konjunktiv2', sx('wäre', 'wärest', 'wäre', 'wären', 'wäret', 'wären'));
  eq([C.conjugate('de', 'sein', 'konjunktiv2').alts[1], C.conjugate('de', 'sein', 'konjunktiv2').alts[4]], [['wärst'], ['wärt']], 'de sein konjunktiv2: wärst, wärt');
  cmd('de', 'haben', 'konjunktiv2', sx('hätte', 'hättest', 'hätte', 'hätten', 'hättet', 'hätten'));
  cmd('de', 'werden', 'konjunktiv2', sx('würde', 'würdest', 'würde', 'würden', 'würdet', 'würden'));
  cmd('de', 'tun', 'konjunktiv2', sx('täte', 'tätest', 'täte', 'täten', 'tätet', 'täten'));
  cmd('de', 'kommen', 'konjunktiv2', sx('käme', 'kämest', 'käme', 'kämen', 'kämet', 'kämen'));
  cmd('de', 'gehen', 'konjunktiv2', sx('ginge', 'gingest', 'ginge', 'gingen', 'ginget', 'gingen'));
  cmd('de', 'geben', 'konjunktiv2', sx('gäbe', 'gäbest', 'gäbe', 'gäben', 'gäbet', 'gäben'));
  cmd('de', 'bleiben', 'konjunktiv2', sx('bliebe', 'bliebest', 'bliebe', 'blieben', 'bliebet', 'blieben'));
  cmd('de', 'finden', 'konjunktiv2', sx('fände', 'fändest', 'fände', 'fänden', 'fändet', 'fänden'));
  cmd('de', 'nehmen', 'konjunktiv2', sx('nähme', 'nähmest', 'nähme', 'nähmen', 'nähmet', 'nähmen'));
  cmd('de', 'sehen', 'konjunktiv2', sx('sähe', 'sähest', 'sähe', 'sähen', 'sähet', 'sähen'));
  cmd('de', 'fahren', 'konjunktiv2', sx('führe', 'führest', 'führe', 'führen', 'führet', 'führen'));
  cmd('de', 'lassen', 'konjunktiv2', sx('ließe', 'ließest', 'ließe', 'ließen', 'ließet', 'ließen'));
  cmd('de', 'tragen', 'konjunktiv2', sx('trüge', 'trügest', 'trüge', 'trügen', 'trüget', 'trügen'));
  cmd('de', 'ziehen', 'konjunktiv2', sx('zöge', 'zögest', 'zöge', 'zögen', 'zöget', 'zögen'));
  cmd('de', 'können', 'konjunktiv2', sx('könnte', 'könntest', 'könnte', 'könnten', 'könntet', 'könnten'));
  cmd('de', 'müssen', 'konjunktiv2', sx('müsste', 'müsstest', 'müsste', 'müssten', 'müsstet', 'müssten'));
  cmd('de', 'dürfen', 'konjunktiv2', sx('dürfte', 'dürftest', 'dürfte', 'dürften', 'dürftet', 'dürften'));
  cmd('de', 'mögen', 'konjunktiv2', sx('möchte', 'möchtest', 'möchte', 'möchten', 'möchtet', 'möchten'));
  cmd('de', 'sollen', 'konjunktiv2', sx('sollte', 'solltest', 'sollte', 'sollten', 'solltet', 'sollten'));
  cmd('de', 'wollen', 'konjunktiv2', sx('wollte', 'wolltest', 'wollte', 'wollten', 'wolltet', 'wollten'));
  cmd('de', 'wissen', 'konjunktiv2', sx('wüsste', 'wüsstest', 'wüsste', 'wüssten', 'wüsstet', 'wüssten'));
  cmd('de', 'bringen', 'konjunktiv2', sx('brächte', 'brächtest', 'brächte', 'brächten', 'brächtet', 'brächten'));
  cmd('de', 'denken', 'konjunktiv2', sx('dächte', 'dächtest', 'dächte', 'dächten', 'dächtet', 'dächten'));
  cmd('de', 'machen', 'konjunktiv2', sx('machte', 'machtest', 'machte', 'machten', 'machtet', 'machten'));
  cmd('de', 'arbeiten', 'konjunktiv2', sx('arbeitete', 'arbeitetest', 'arbeitete', 'arbeiteten', 'arbeitetet', 'arbeiteten'));
  cmd('de', 'ankommen', 'konjunktiv2', w('käme an | kämest an | käme an | kämen an | kämet an | kämen an'));
  cmd('de', 'stehen', 'konjunktiv2', sx('stände', 'ständest', 'stände', 'ständen', 'ständet', 'ständen'));
  eq(C.conjugate('de', 'stehen', 'konjunktiv2').alts.map((a) => a[0]), ['stünde', 'stündest', 'stünde', 'stünden', 'stündet', 'stünden'], 'de stehen konjunktiv2: stünde');
  eq(C.conjugate('de', 'kennen', 'konjunktiv2').forms.filter(Boolean), [], 'de kennen konjunktiv2 is left to the teacher');
  // German: the dative reflexive
  cmd('de', 'sich (dat.) vorstellen', 'present', w('stelle mir vor | stellst dir vor | stellt sich vor | stellen uns vor | stellt euch vor | stellen sich vor'));
  cmd('de', 'sich (dat.) vorstellen', 'perfect', w('habe mir vorgestellt | hast dir vorgestellt | hat sich vorgestellt | haben uns vorgestellt | habt euch vorgestellt | haben sich vorgestellt'));
  cmd('de', 'sich vorstellen', 'present', w('stelle mich vor | stellst dich vor | stellt sich vor | stellen uns vor | stellt euch vor | stellen sich vor'), '(no marker: introducing oneself, accusative)');
  cmd('de', 'sich merken', 'present', w('merke mir | merkst dir | merkt sich | merken uns | merkt euch | merken sich'));
  cmd('de', 'sich kaufen', 'perfect', w('habe mir gekauft | hast dir gekauft | hat sich gekauft | haben uns gekauft | habt euch gekauft | haben sich gekauft'));
  cmd('de', 'sich (dat.) waschen', 'present', w('wasche mir | wäschst dir | wäscht sich | waschen uns | wascht euch | waschen sich'));
  cmd('de', 'sich waschen', 'present', w('wasche mich | wäschst dich | wäscht sich | waschen uns | wascht euch | waschen sich'), '(accusative stays the default)');
  eq(forms('de', 'sich waschen', 'present', { dative: true }), w('wasche mir | wäschst dir | wäscht sich | waschen uns | wascht euch | waschen sich'), 'de: opts.dative turns the pronoun');
  eq(forms('de', { infinitive: 'sich anziehen', dative: true }, 'present'), w('ziehe mir an | ziehst dir an | zieht sich an | ziehen uns an | zieht euch an | ziehen sich an'), 'de: a record marked dative');
  eq(C.match('wasche mir', 'wasche mir', { lang: 'de' }).verdict, 'correct', 'de: a typed dative pronoun matches');
  eq(C.match('stelle vor', 'stelle mir vor', { lang: 'de' }).verdict, 'close', 'de: a missing dative pronoun is close');
  // German: the participle's ge- rule, the old exceptions kept and the rule behind them
  const PARTS = { bellen: 'gebellt', betteln: 'gebettelt', ernten: 'geerntet', gerben: 'gegerbt', erben: 'geerbt', beten: 'gebetet', beugen: 'gebeugt', beichten: 'gebeichtet', entern: 'geentert',
    besuchen: 'besucht', erklären: 'erklärt', entdecken: 'entdeckt', bestellen: 'bestellt', zerstören: 'zerstört', enttäuschen: 'enttäuscht', vergnügen: 'vergnügt', erinnern: 'erinnert',
    beachten: 'beachtet', erlauben: 'erlaubt', gehören: 'gehört', verbrennen: 'verbrennt', begrüßen: 'begrüßt', studieren: 'studiert', verkaufen: 'verkauft', bezahlen: 'bezahlt' };
  for (const v of Object.keys(PARTS)) eq(C.participle('de', v), PARTS[v], `de ${v}: the participle`);

  // Latin: the perfect passive
  cmd('la', 'amare', 'perfect-passive', sx('amātus sum', 'amātus es', 'amātus est', 'amātī sumus', 'amātī estis', 'amātī sunt'));
  cmd('la', 'monere', 'perfect-passive', sx('monitus sum', 'monitus es', 'monitus est', 'monitī sumus', 'monitī estis', 'monitī sunt'));
  cmd('la', 'regere', 'perfect-passive', sx('rēctus sum', 'rēctus es', 'rēctus est', 'rēctī sumus', 'rēctī estis', 'rēctī sunt'));
  cmd('la', 'capere', 'perfect-passive', sx('captus sum', 'captus es', 'captus est', 'captī sumus', 'captī estis', 'captī sunt'));
  cmd('la', 'audire', 'perfect-passive', sx('audītus sum', 'audītus es', 'audītus est', 'audītī sumus', 'audītī estis', 'audītī sunt'));
  cmd('la', 'mittere', 'perfect-passive', sx('missus sum', 'missus es', 'missus est', 'missī sumus', 'missī estis', 'missī sunt'));
  cmd('la', 'ducere', 'perfect-passive', sx('ductus sum', 'ductus es', 'ductus est', 'ductī sumus', 'ductī estis', 'ductī sunt'));
  cmd('la', 'adducere', 'perfect-passive', sx('adductus sum', 'adductus es', 'adductus est', 'adductī sumus', 'adductī estis', 'adductī sunt'));
  cmd('la', 'scribere', 'perfect-passive', sx('scrīptus sum', 'scrīptus es', 'scrīptus est', 'scrīptī sumus', 'scrīptī estis', 'scrīptī sunt'));
  cmd('la', 'facere', 'perfect-passive', sx('factus sum', 'factus es', 'factus est', 'factī sumus', 'factī estis', 'factī sunt'));
  cmd('la', 'ferre', 'perfect-passive', sx('lātus sum', 'lātus es', 'lātus est', 'lātī sumus', 'lātī estis', 'lātī sunt'));
  cmd('la', 'dare', 'perfect-passive', sx('datus sum', 'datus es', 'datus est', 'datī sumus', 'datī estis', 'datī sunt'));
  cmd('la', 'amare', 'pluperfect-passive', sx('amātus eram', 'amātus erās', 'amātus erat', 'amātī erāmus', 'amātī erātis', 'amātī erant'));
  cmd('la', 'amare', 'future-perfect-passive', sx('amātus erō', 'amātus eris', 'amātus erit', 'amātī erimus', 'amātī eritis', 'amātī erunt'));
  for (const v of ['esse', 'ire', 'posse', 'velle', 'stare', 'loqui', 'conari', 'mori', 'sequi', 'ambulare', 'venire', 'discere']) {
    for (const t of ['perfect-passive', 'pluperfect-passive', 'future-perfect-passive']) eq(forms('la', v, t).filter(Boolean), [], `la ${v} ${t}: none (no personal passive, or a deponent: Devon's L4)`);
  }
  // Latin: the deponent perfect system is the participle and sum (Devon's L4, 2026-11-03), agreeing as the perfect passive does
  cmd('la', 'loqui', 'perfect', sx('locūtus sum', 'locūtus es', 'locūtus est', 'locūtī sumus', 'locūtī estis', 'locūtī sunt'));
  cmd('la', 'loqui', 'pluperfect', sx('locūtus eram', 'locūtus erās', 'locūtus erat', 'locūtī erāmus', 'locūtī erātis', 'locūtī erant'));
  cmd('la', 'loqui', 'future-perfect', sx('locūtus erō', 'locūtus eris', 'locūtus erit', 'locūtī erimus', 'locūtī eritis', 'locūtī erunt'));
  cmd('la', 'sequi', 'perfect', sx('secūtus sum', 'secūtus es', 'secūtus est', 'secūtī sumus', 'secūtī estis', 'secūtī sunt'));
  cmd('la', 'conari', 'perfect', sx('cōnātus sum', 'cōnātus es', 'cōnātus est', 'cōnātī sumus', 'cōnātī estis', 'cōnātī sunt'));
  cmd('la', 'vereri', 'pluperfect', sx('veritus eram', 'veritus erās', 'veritus erat', 'veritī erāmus', 'veritī erātis', 'veritī erant'));
  cmd('la', 'mori', 'perfect', sx('mortuus sum', 'mortuus es', 'mortuus est', 'mortuī sumus', 'mortuī estis', 'mortuī sunt'), '(-uus keeps its u: mortuī)');
  cmd('la', 'pati', 'future-perfect', sx('passus erō', 'passus eris', 'passus erit', 'passī erimus', 'passī eritis', 'passī erunt'));
  const DEP_PPP = { loqui: 'locūtus', sequi: 'secūtus', uti: 'ūsus', nasci: 'nātus', proficisci: 'profectus', conari: 'cōnātus', hortari: 'hortātus',
    mirari: 'mīrātus', arbitrari: 'arbitrātus', vereri: 'veritus', mori: 'mortuus', pati: 'passus', progredi: 'progressus' };
  for (const v of Object.keys(DEP_PPP)) {
    eq(forms('la', v, 'perfect')[0], DEP_PPP[v] + ' sum', `la ${v}: the deponent perfect is its participle and sum`);
    eq(C.lookup('la', v).ppp, DEP_PPP[v], `la ${v}: the deponent's participle is typed on its record`);
  }
  eq(C.conjugate('la', 'loqui', 'perfect').notes.map((n) => n.kind), Array(6).fill('irregular'), 'la a deponent perfect is noted as a lexical participle, not a rule');
  eq(forms('la', { infinitive: 'hortari', 'class': 'a', stem: 'hort', deponent: true }, 'perfect'), Array(6).fill(''), 'la a deponent with no typed participle is left empty, not guessed from its class');
  eq(forms('la', C.merge(C.lookup('la', 'loqui'), { infinitive: 'loqui', ppp: 'loquūtus' }), 'perfect')[3], 'loquūtī sumus', 'la a teacher\'s participle replaces the pack\'s');
  eq(forms('la', 'regere', 'perfect')[0], 'rēxī', 'la an active verb keeps its own perfect');
  // Latin: the imperative
  const imp = (a, b) => sx('', a, '', '', b, '');
  cmd('la', 'amare', 'imperative', imp('amā', 'amāte'));
  cmd('la', 'monere', 'imperative', imp('monē', 'monēte'));
  cmd('la', 'regere', 'imperative', imp('rege', 'regite'));
  cmd('la', 'capere', 'imperative', imp('cape', 'capite'));
  cmd('la', 'audire', 'imperative', imp('audī', 'audīte'));
  cmd('la', 'scribere', 'imperative', imp('scrībe', 'scrībite'));
  cmd('la', 'dicere', 'imperative', imp('dīc', 'dīcite'));
  cmd('la', 'ducere', 'imperative', imp('dūc', 'dūcite'));
  cmd('la', 'adducere', 'imperative', imp('addūc', 'addūcite'));
  cmd('la', 'facere', 'imperative', imp('fac', 'facite'));
  cmd('la', 'ferre', 'imperative', imp('fer', 'ferte'));
  cmd('la', 'esse', 'imperative', imp('es', 'este'));
  cmd('la', 'ire', 'imperative', imp('ī', 'īte'));
  cmd('la', 'dare', 'imperative', imp('dā', 'date'));
  cmd('la', 'stare', 'imperative', imp('stā', 'stāte'));
  cmd('la', 'loqui', 'imperative', imp('loquere', 'loquiminī'));
  cmd('la', 'sequi', 'imperative', imp('sequere', 'sequiminī'));
  cmd('la', 'conari', 'imperative', imp('cōnāre', 'cōnāminī'));
  cmd('la', 'vereri', 'imperative', imp('verēre', 'verēminī'));
  cmd('la', 'mori', 'imperative', imp('morere', 'moriminī'));
  eq(forms('la', 'posse', 'imperative').filter(Boolean), [], 'la posse has no imperative');
  // the future imperative (AI-88): tū, is/ea/id, vōs, eī; none for ego and nōs
  const fim = (a, b, c) => sx('', a, a, '', b, c);
  cmd('la', 'amare', 'future-imperative', fim('amātō', 'amātōte', 'amantō'));
  cmd('la', 'monere', 'future-imperative', fim('monētō', 'monētōte', 'monentō'));
  cmd('la', 'regere', 'future-imperative', fim('regitō', 'regitōte', 'reguntō'));
  cmd('la', 'capere', 'future-imperative', fim('capitō', 'capitōte', 'capiuntō'));
  cmd('la', 'audire', 'future-imperative', fim('audītō', 'audītōte', 'audiuntō'));
  cmd('la', 'esse', 'future-imperative', fim('estō', 'estōte', 'suntō'));
  cmd('la', 'ferre', 'future-imperative', fim('fertō', 'fertōte', 'feruntō'));
  cmd('la', 'ire', 'future-imperative', fim('ītō', 'ītōte', 'euntō'));
  cmd('la', 'dare', 'future-imperative', fim('datō', 'datōte', 'dantō'));
  cmd('la', 'scire', 'future-imperative', fim('scītō', 'scītōte', 'sciuntō'));
  cmd('la', 'dicere', 'future-imperative', fim('dīcitō', 'dīcitōte', 'dīcuntō'));
  cmd('la', 'facere', 'future-imperative', fim('facitō', 'facitōte', 'faciuntō'));
  cmd('la', 'adducere', 'future-imperative', fim('addūcitō', 'addūcitōte', 'addūcuntō'));
  eq(forms('la', 'loqui', 'future-imperative'), ['', 'loquitor', 'loquitor', '', '', 'loquuntor'], 'la a deponent future imperative is -tor / -ntor, none for vōs');
  eq(forms('la', 'hortari', 'future-imperative'), ['', 'hortātor', 'hortātor', '', '', 'hortantor'], 'la hortari future imperative');
  eq(forms('la', 'posse', 'future-imperative').filter(Boolean), [], 'la posse has no future imperative');
  eq(forms('la', 'velle', 'future-imperative').filter(Boolean), [], 'la velle has no future imperative');
  eq(C.conjugate('la', 'amare', 'future-imperative').reviewed, false, 'la the future imperative is unreviewed');

  // every language still offers the six it always did (a page's default list does not move)
  eq(C.languages().find((l) => l.id === 'la').tenses.map((t) => t.id), ['present', 'imperfect', 'future', 'perfect', 'pluperfect', 'future-perfect'], 'la: the six unchanged');

  return fails;
}

// (1) 079 parity: the page's own templates and irregular tables, read off the files
function parity(win) {
  const C = win.Conjugate;
  const fails = [];
  // 079's TEMPLATES are computed from the engine now (v474), so the page holds no literal to read.
  // The forms it printed before are frozen in _079-templates-frozen.json (cut from the page at
  // 6c84811); the poster-level proof is smoke-callouts.mjs against golden-old-posters.json.
  const T = JSON.parse(read('Tools/conjugate/test/_079-templates-frozen.json'));
  const page = read('Tools/079-verb-conjugation-poster-generator.html');
  if (!/Conjugate\.conjugate\(lang, v\.verb, tense\)/.test(page)) fails.push('079 no longer computes its starters from Conjugate.conjugate');
  if (/forms: \['(hablo|parle|soy)'/.test(page)) fails.push('079 holds a typed-out starter form again');
  let n = 0;
  for (const key of Object.keys(T)) {
    const t = T[key];
    if (!t.lang) continue;
    for (const panel of t.panels) {
      const verb = panel.name.replace(/^-[A-Z]+:\s*/, '').replace(/\s*\(.*$/, '');
      const got = C.conjugate(t.lang, verb, t.tense).forms;
      n += 6;
      if (JSON.stringify(got) !== JSON.stringify(panel.forms)) fails.push(`079 parity ${key}/${verb}: engine ${JSON.stringify(got)}, page ${JSON.stringify(panel.forms)}`);
    }
  }
  if (n !== 132) fails.push(`079 parity: expected 132 template forms (108 regular + 24 in the two irregular templates), compared ${n}`);
  // irregulars.js computes its forms from the engine; the 41 tables it used to hold as literals are frozen in
  // _079-irregulars-frozen.json, and both the engine and the page's data are held to them
  const frozen = JSON.parse(read('Tools/conjugate/test/_079-irregulars-frozen.json'));
  const ictx = { window: {} };
  vm.createContext(ictx);
  for (const f of FILES) vm.runInContext(read(f), ictx, { filename: f });
  vm.runInContext(read('Tools/verb-conjugation-poster-generator/irregulars.js'), ictx);
  const I = ictx.window.VCP_IRREGULARS;
  let tables = 0;
  if (JSON.stringify(Object.keys(I.tenses)) !== JSON.stringify(Object.keys(frozen))) fails.push('079 irregulars: not the same six tenses as the frozen literals');
  for (const key of Object.keys(frozen)) {
    const f = frozen[key], page = I.tenses[key];
    if (!page) { fails.push(`079 irregulars ${key}: missing from the page's data`); continue; }
    if (JSON.stringify(page.verbs.map((v) => v.id)) !== JSON.stringify(f.verbs.map((v) => v.id))) fails.push(`079 irregulars ${key}: not the same verbs in the same order`);
    for (const v of f.verbs) {
      tables++;
      const got = C.conjugate(f.lang, v.id, f.tense).forms;
      if (JSON.stringify(got) !== JSON.stringify(v.forms)) fails.push(`079 irregulars ${key}/${v.id}: engine ${JSON.stringify(got)}, frozen ${JSON.stringify(v.forms)}`);
      const pv = page.verbs.find((x) => x.id === v.id);
      if (!pv || JSON.stringify(pv.forms) !== JSON.stringify(v.forms) || pv.name !== v.name) fails.push(`079 irregulars ${key}/${v.id}: the page's data is not the frozen literal`);
    }
  }
  if (tables !== 41) fails.push(`079 irregulars: expected 41 tables, found ${tables}`);
  return fails;
}

// Broken copies: each breaks one thing; the suite must fail on every one.
const BROKEN = [
  ['the c>qu rule writes q', '_shared/conjugate-es.js', "stemRepl: [/c$/, 'qu']", "stemRepl: [/c$/, 'q']"],
  ['the z>c rule is gone', '_shared/conjugate-es.js', "stemRepl: [/z$/, 'c']", "stemRepl: [/z$/, 'z']"],
  ['the strong preterite loses its j rule', '_shared/conjugate-es.js', "strongAfterJ: 'eron'", "strongAfterJ: 'ieron'"],
  ['tener loses its preterite stem', '_shared/conjugate-es.js', "preterite: 'tuv'", "preterite: 'tuw'"],
  ['the weak stem is not used', '_shared/conjugate-es.js', "weak: 'u' }", "weak: 'o' }"],
  ['the future endings lose an accent', '_shared/conjugate-es.js', "var EV = ['é', 'ás', 'á', 'emos', 'éis', 'án']", "var EV = ['e', 'as', 'a', 'emos', 'eis', 'an']"],
  ['the imparfait loses its 3rd person ending', '_shared/conjugate-fr.js', "var IMP = ['ais', 'ais', 'ait'", "var IMP = ['ais', 'ais', 'at'"],
  ['agreement is not noted', '_shared/conjugate-fr.js', "agreementAux: 'être'", "agreementAux: 'xxx'"],
  ['payer loses its second form', '_shared/conjugate-fr.js', "stemRepl: [/y$/, 'i'], alt: true", "stemRepl: [/y$/, 'i']"],
  ['the c>ç rule is gone', '_shared/conjugate-fr.js', "stemRepl: [/c$/, 'ç']", "stemRepl: [/c$/, 'c']"],
  ['the ge>g rule is gone', '_shared/conjugate-fr.js', "stemRepl: [/e$/, '']", "stemRepl: [/x$/, '']"],
  ['haïr elides', '_shared/conjugate-fr.js', "aspirateH: ['haïr']", "aspirateH: []"],
  ['ü is no longer accepted as u', '_shared/conjugate.js', "t === e.replace(/\\u00fc/g, 'u')", "false"],
  ['ñ is treated as an accent', '_shared/conjugate.js', "if (/[\\u0300-\\u036f]/.test(ch) && /[aeiou]/i.test(prev)) continue;", "if (/[\\u0300-\\u036f]/.test(ch)) continue;"],
  ['the answer check ignores pronouns', '_shared/conjugate.js', "if (st === se) return { verdict: 'close', reason: 'pronoun' };", ''],
  ['the module says reviewed', '_shared/conjugate.js', "var STATUS = 'unreviewed';", "var STATUS = 'reviewed';"],
  ['a result says reviewed', '_shared/conjugate.js', "known: ctx.known, reviewed: false", "known: ctx.known, reviewed: true"],
  ['a teacher cell is not noted', '_shared/conjugate.js', "kinds: [teach ? 'teacher' : 'irregular']", "kinds: ['irregular']"],
  ['prefix derivation takes any ending', '_shared/conjugate.js', "r.prefixes.indexOf(pre) >= 0 &&", ''],
  ['German e-insertion is gone', '_shared/conjugate-de.js', "stemRepl: [/$/, 'e'], literalToo: true", "stemRepl: [/$/, ''], literalToo: true"],
  ['German strong stems skip the e-insertion rule', '_shared/conjugate-de.js', "stemRepl: [/$/, 'e'], literalToo: true", "stemRepl: [/$/, 'e']"],
  ['German du isst is spelled isst-st', '_shared/conjugate-de.js', "endRepl: [/^st$/, 't'] }", "endRepl: [/^st$/, 'st'] }"],
  ['German strong s-stems lose the e', '_shared/conjugate-de.js', "endRepl: [/^st$/, 'est'], literalToo: true", "endRepl: [/^st$/, 'st'], literalToo: true"],
  ['German -eln ich form keeps its e', '_shared/conjugate-de.js', "stemRepl: [/el$/, 'le']", "stemRepl: [/el$/, 'el']"],
  ['German drops the auf separable prefix', '_shared/conjugate-de.js', "'an', 'auf', 'aus'", "'an', 'aus'"],
  ['German drops the ankommen aux', '_shared/conjugate-de.js', "strong('kommen', 'kam', 'gekommen', SEIN)", "strong('kommen', 'kam', 'gekommen')"],
  ['German würde loses its umlaut', '_shared/conjugate-de.js', "forms: ['würde', 'würdest'", "forms: ['wurde', 'wurdest'"],
  ['German werde becomes wirde', '_shared/conjugate-de.js', "forms: ['werde', 'wirst'", "forms: ['wirde', 'wirst'"],
  ['German strong endings are weak', '_shared/conjugate-de.js', "strongEndings: ['', 'st', '', 'en', 't', 'en']", "strongEndings: ['e', 'est', 'e', 'en', 'et', 'en']"],
  ['German strong flag is ignored', '_shared/conjugate.js', "(!tdef.strongIf || rec[tdef.strongIf])", "(!tdef.strongIf || !rec[tdef.strongIf])"],
  ['German a>ä is a>a', '_shared/conjugate-de.js', "'a>ä': { find: 'a', boot: 'ä',", "'a>ä': { find: 'a', boot: 'a',"],
  ['German e>ie loses its i', '_shared/conjugate-de.js', "'e>ie': { find: 'e', boot: 'ie' }", "'e>ie': { find: 'e', boot: 'i' }"],
  ['German participle forgets ge-', '_shared/conjugate-de.js', "return (noGe ? '' : 'ge') + stem", "return stem"],
  ['German be- verbs get ge-', '_shared/conjugate-de.js', "/^(?:be|emp|ent|er|ge|miss|ver|zer)(.{4,})$/", "/^(?:xxxx)(.{4,})$/"],
  ['German -ieren verbs get ge-', '_shared/conjugate-de.js', "/ieren$/.test(inf) || ", ""],
  ['German Konjunktiv I loses its -est', '_shared/conjugate-de.js', "endings: { en: ['e', 'est', 'e', 'en', 'et', 'en']", "endings: { en: ['e', 'st', 'e', 'en', 't', 'en']"],
  ['German the separable prefix is not placed', '_shared/conjugate.js', "c.forms = c.forms.map(function (f) { return f + ' ' + ctx.sep; });", ""],
  ['German a separable verb needs no known remainder', '_shared/conjugate.js', "&& knownBase(p, inf.slice(pre.length))) {", ") {"],
  ['ß typed as ss is wrong', '_shared/conjugate.js', "t === e.replace(/\\u00df/g, 'ss')", "false"],
  ['German formal Sie is not the plural', '_shared/conjugate-de.js', "persons: ['ich', 'du', 'er / sie / es', 'wir', 'ihr', 'sie / Sie']", "persons: ['ich', 'du', 'er / sie / es', 'wir', 'ihr', 'sie']"],
  ['Latin third-conjugation future is -bit', '_shared/conjugate-la.js', "c: ['am', 'ēs', 'et', 'ēmus', 'ētis', 'ent']", "c: ['ābō', 'ābis', 'ābit', 'ābimus', 'ābitis', 'ābunt']"],
  ['Latin -io verbs lose their i', '_shared/conjugate-la.js', "io: ['iō', 'is', 'it', 'imus', 'itis', 'iunt']", "io: ['ō', 'is', 'it', 'imus', 'itis', 'unt']"],
  ['Latin fourth-conjugation macrons', '_shared/conjugate-la.js', "i: ['iō', 'īs', 'it', 'īmus', 'ītis', 'iunt']", "i: ['iō', 'is', 'it', 'imus', 'itis', 'iunt']"],
  ['Latin perfect endings', '_shared/conjugate-la.js', "pre + 'ērunt'", "pre + 'erunt'"],
  ['Latin pluperfect uses the perfect stem', '_shared/conjugate-la.js', "stemsAlias: 'perfect', strongEndings: pluEnds('')", "strongEndings: pluEnds('')"],
  ['Latin future perfect endings', '_shared/conjugate-la.js', "['erō', 'eris', 'erit', 'erimus', 'eritis', 'erint']", "['erō', 'eris', 'erit', 'erimus', 'eritis', 'erunt']"],
  ['Latin dīcere loses its long vowel', '_shared/conjugate-la.js', "c3('dicere', 'dīx', 'dīc')", "c3('dicere', 'dīx')"],
  ['Latin rēxī becomes regsī', '_shared/conjugate-la.js', "c3('regere', 'rēx')", "c3('regere', 'regs')"],
  ['Latin a lexical stem is ignored', '_shared/conjugate.js', "rec && rec.stem != null ? rec.stem : ", ""],
  ['Latin sum is regular', '_shared/conjugate-la.js', "present: pr('sum es est sumus estis sunt')", "present: pr('so es est sumus estis sunt')"],
  ['Latin dare keeps its long a', '_shared/conjugate-la.js', "imperfect: pr('dabam dabās", "imperfect: pr('dābam dābās"],
  ['Latin capere perfect', '_shared/conjugate-la.js', "io('capere', 'cēp')", "io('capere', 'cap')"],
  ['Italian -ciare keeps its i', '_shared/conjugate-it.js', "stemRepl: [/i$/, ''] },\n      // studiare", "stemRepl: [/x$/, ''] },\n      // studiare"],
  ['Italian -iare doubles its i', '_shared/conjugate-it.js', "{ id: 'ii>i', stem: /i$/, next: /^i/, stemRepl: [/i$/, ''] }", "{ id: 'ii>i', stem: /i$/, next: /^i/, stemRepl: [/x$/, ''] }"],
  ['Italian -care loses its h', '_shared/conjugate-it.js', "stemRepl: [/$/, 'h'] }", "stemRepl: [/$/, ''] }"],
  ['Italian -are future keeps a', '_shared/conjugate-it.js', "futureSuffix: 'er', participle: { add: 'ato' }", "futureSuffix: 'ar', participle: { add: 'ato' }"],
  ['Italian -ire future', '_shared/conjugate-it.js', "futureSuffix: 'ir', participle: { add: 'ito' }, not", "futureSuffix: 'er', participle: { add: 'ito' }, not"],
  ['Italian -isc- endings', '_shared/conjugate-it.js', "isc: ['isco', 'isci', 'isce', 'iamo', 'ite', 'iscono']", "isc: ['o', 'i', 'e', 'iamo', 'ite', 'ono']"],
  ['Italian finire loses its -isc- flag', '_shared/conjugate-it.js', "['finire', 'capire',", "['capire',"],
  ['Italian plural agreement', '_shared/conjugate-it.js', "agreementPlural: [/o$/, 'i']", "agreementPlural: [/o$/, 'o']"],
  ['Italian andare takes avere', '_shared/conjugate-it.js', "stems: { future: 'andr' }, auxiliary: 'essere'", "stems: { future: 'andr' }"],
  ['Italian andare future stem', '_shared/conjugate-it.js', "future: 'andr'", "future: 'and'"],
  ['Italian congiuntivo of -ere', '_shared/conjugate-it.js', "ere: ['a', 'a', 'a', 'iamo', 'iate', 'ano'], ire:", "ere: ['i', 'i', 'i', 'iamo', 'iate', 'ino'], ire:"],
  ['Italian condizionale endings', '_shared/conjugate-it.js', "endings: { all: ['ei', 'esti', 'ebbe', 'emmo', 'este', 'ebbero'] }", "endings: { all: ['ei', 'esti', 'ebbe', 'emmo', 'este', 'ebbe'] }"],
  ['Italian fare imperfect stem', '_shared/conjugate-it.js', "imperfect: 'fac'", "imperfect: 'far'"],
  ['Italian uscire present', '_shared/conjugate-it.js', "present: pr('esco esci esce", "present: pr('uscio esci esce"],
  ['German reflexive pronoun goes first', '_shared/conjugate-de.js', "reflexivePlacement: 'after'", "reflexivePlacement: 'before'"],
  ['German reflexive pronouns', '_shared/conjugate-de.js', "['mich', 'dich', 'sich', 'uns', 'euch', 'sich']", "['mich', 'dich', 'sich', 'uns', 'euch', 'euch']"],
  ['German reflexive perfect takes sein', '_shared/conjugate-de.js', "reflexiveAux: 'haben'", "reflexiveAux: 'sein'"],
  ['Italian lavarsi loses its vowel', '_shared/conjugate-it.js', "restore: 'e'", "restore: ''"],
  ['Italian reflexive takes avere', '_shared/conjugate-it.js', "reflexiveAux: 'essere'", "reflexiveAux: 'avere'"],
  ['Italian reflexive pronouns', '_shared/conjugate-it.js', "['mi', 'ti', 'si', 'ci', 'vi', 'si']", "['mi', 'ti', 'si', 'ci', 'ti', 'si']"],
  ['reflexive pronoun placement is ignored', '_shared/conjugate.js', "if (ctx.p.reflexivePlacement === 'after') {", "if (false) {"],
  ['a restore vowel is ignored', '_shared/conjugate.js', "+ (r.restore || '');", ";"],
  ['Spanish nosotros -ra loses its accent', '_shared/conjugate.js', "if (dd.accent && dd.accent.indexOf(slot) >= 0)", "if (false)"],
  ['Spanish -ra endings', '_shared/conjugate-es.js', "['ra', 'ras', 'ra', 'ramos', 'rais', 'ran']", "['ra', 'ras', 'ra', 'ramos', 'rais', 'ra']"],
  ['Spanish vosotros command', '_shared/conjugate-es.js', "{ infinitive: [/r$/, 'd'] }", "{ infinitive: [/r$/, 'r'] }"],
  ['Spanish usted command is the indicative', '_shared/conjugate-es.js', "{ from: 'subjunctive', slot: 2 }, { from: 'subjunctive', slot: 3 }", "{ from: 'present', slot: 2 }, { from: 'subjunctive', slot: 3 }"],
  ['Spanish hacer tú command', '_shared/conjugate-es.js', "command: pr('. haz . . . .')", "command: pr('. hace . . . .')"],
  ['Spanish ir nosotros command', '_shared/conjugate-es.js', "3: 'vamos / vayamos'", "3: 'vayamos'"],
  ['Spanish mantén loses its accent', '_shared/conjugate.js', "if (t === 'command' && ACCENTED_MONO[f]) f = ACCENTED_MONO[f];", ""],
  ['Spanish present perfect uses haber in the past', '_shared/conjugate-es.js', "compound: { auxiliary: 'haber', tense: 'present' }", "compound: { auxiliary: 'haber', tense: 'preterite' }"],
  ['a reflexive command is guessed', '_shared/conjugate.js', "if (tdef.noReflexive && ctx.reflexive)", "if (false)"],
  ['an extra tense leaks into the default list', '_shared/conjugate.js', "tenses: p.tenses.map(function (t) { return { id: t.id, name: t.name, mood: t.mood }; }),", "tenses: p.tenses.concat(p.extraTenses).map(function (t) { return { id: t.id, name: t.name, mood: t.mood }; }),"],
  ['German pluperfect uses the Perfekt auxiliary tense', '_shared/conjugate-de.js', "compound: { auxiliary: 'haben', tense: 'preterite' } },\n      { id: 'passive'", "compound: { auxiliary: 'haben', tense: 'present' } },\n      { id: 'passive'"],
  ['German passive uses the infinitive', '_shared/conjugate-de.js', "forms: ['werde', 'wirst', 'wird', 'werden', 'werdet', 'werden'], part: 'participle'", "forms: ['werde', 'wirst', 'wird', 'werden', 'werdet', 'werden'], part: 'infinitive'"],
  ['German passive preterite is wird', '_shared/conjugate-de.js', "forms: ['wurde', 'wurdest', 'wurde', 'wurden', 'wurdet', 'wurden'], part: 'participle'", "forms: ['wurde', 'wirst', 'wurde', 'wurden', 'wurdet', 'wurden'], part: 'participle'"],
  ['German imperative wir loses Sie', '_shared/conjugate-de.js', "append: [null, null, null, ' wir', null, ' Sie']", "append: [null, null, null, ' wir', null, null]"],
  ['German imperative of fahren takes the umlaut', '_shared/conjugate-de.js', "'a>ä': { find: 'a', boot: 'ä', 'in': ['present'] }", "'a>ä': { find: 'a', boot: 'ä' }"],
  ['German imperative arbeite loses its e (rule)', '_shared/conjugate-de.js', "id: 'e-imperative', tenses: ['imperative']", "id: 'e-imperative', tenses: ['nothing']"],
  ['German imperative ihr ending', '_shared/conjugate-de.js', "endings: { en: ['', '', '', 'en', 't', 'en'], eln:", "endings: { en: ['', '', '', 'en', 'st', 'en'], eln:"],
  ['German imperative of sammeln keeps el', '_shared/conjugate-de.js', "'subjunctive', 'imperative'], cls: ['eln']", "'subjunctive'], cls: ['eln']"],
  ['German sein imperative', '_shared/conjugate-de.js', "imperative: { 1: 'sei', 3: 'seien wir'", "imperative: { 1: 'bist', 3: 'seien wir'"],
  ['German nimm', '_shared/conjugate-de.js', "imperative: pr('. nimm . . . .')", "imperative: pr('. nehm . . . .')"],
  ['German a modal gets an imperative', '_shared/conjugate-de.js', "rec('können', { defective: { tenses: ['imperative', 'passive', 'passive-preterite'] }, ", "rec('können', { "],
  ['German a separable imperative puts the prefix before wir', '_shared/conjugate.js', "f + tdef.append[slot]; });\n    }\n    // the separable", "tdef.append[slot] + f; });\n    }\n    // the separable"],
  ['Italian imperfetto del congiuntivo of -are', '_shared/conjugate-it.js', "are: ['assi', 'assi', 'asse', 'assimo', 'aste', 'assero']", "are: ['assi', 'assi', 'asse', 'assimo', 'aste', 'asse']"],
  ['Italian fossi', '_shared/conjugate-it.js', "pr('fossi fossi fosse", "pr('sia fossi fosse"],
  ['Italian fare congiuntivo imperfetto stem', '_shared/conjugate-it.js', "stemsAlias: 'imperfect',\n        endings: { are: ['assi'", "\n        endings: { are: ['assi'"],
  ['Italian tu imperative of -are', '_shared/conjugate-it.js', "byClass: { are: 2 }", "byClass: { are: 1 }"],
  ['Italian sii', '_shared/conjugate-it.js', "command: { 1: 'sii', 4: 'siate' }", "command: { 1: 'sei', 4: 'siate' }"],
  ['Italian di\'', '_shared/conjugate-it.js', "command: { 1: \"di'\" }", "command: { 1: 'dici' }"],
  ['French impératif keeps the -s of -er verbs', '_shared/conjugate-fr.js', "drop: { cls: ['er', 'ir-er'], end: 's' }", "drop: { cls: ['ir-er'], end: 's' }"],
  ['French sois', '_shared/conjugate-fr.js', "command: pr('. sois . soyons soyez .')", "command: pr('. es . soyons soyez .')"],
  ['French impératif has a vous slot', '_shared/conjugate-fr.js', "{ from: 'present', slot: 3 }, { from: 'present', slot: 4 }, null]", "{ from: 'present', slot: 3 }, { from: 'present', slot: 3 }, null]"],
  ['a pick cell ignores byClass', '_shared/conjugate.js', "spec.byClass && spec.byClass[ctx.cls] != null ? spec.byClass[ctx.cls] : spec.slot", "spec.slot"],
  ['Latin present subjunctive of -are', '_shared/conjugate-la.js', "a: ['em', 'ēs', 'et', 'ēmus', 'ētis', 'ent']", "a: ['am', 'ās', 'at', 'āmus', 'ātis', 'ant']"],
  ['Latin imperfect subjunctive of -ere (3rd)', '_shared/conjugate-la.js', "c: ['erem', 'erēs', 'eret', 'erēmus', 'erētis', 'erent']", "c: ['ārem', 'erēs', 'eret', 'erēmus', 'erētis', 'erent']"],
  ['Latin present passive of the 3rd conjugation', '_shared/conjugate-la.js', "c: ['or', 'eris', 'itur', 'imur', 'iminī', 'untur']", "c: ['or', 'ēris', 'itur', 'imur', 'iminī', 'untur']"],
  ['Latin future passive of the 3rd conjugation', '_shared/conjugate-la.js', "c: ['ar', 'ēris', 'ētur', 'ēmur', 'ēminī', 'entur']", "c: ['abor', 'ēris', 'ētur', 'ēmur', 'ēminī', 'entur']"],
  ['Latin imperfect passive', '_shared/conjugate-la.js', "a: ['ābar', 'ābāris', 'ābātur', 'ābāmur', 'ābāminī', 'ābantur']", "a: ['ābar', 'ābāris', 'ābātur', 'ābāmur', 'ābāminī', 'ābuntur']"],
  ['Latin esse gets a passive', '_shared/conjugate-la.js', "rec('esse', { 'class': 'c', defective: { tenses: PASS.concat(PERFPASS) }, ", "rec('esse', { 'class': 'c', "],
  ['Latin sim', '_shared/conjugate-la.js', "pr('sim sīs sit", "pr('sum sīs sit"],
  ['Latin ferre passive', '_shared/conjugate-la.js', "pr('feror ferris fertur", "pr('feror ferēris fertur"],
  ['Latin deponents are active', '_shared/conjugate.js', "if (rec.deponent && tdef.deponentAs)", "if (false)"],
  ['Latin loquor is a 1st conjugation verb', '_shared/conjugate-la.js', "dep('loqui', 'c', 'loqu',", "dep('loqui', 'a', 'loqu',"],
  ['Latin a deponent subjunctive and passive are guessed', '_shared/conjugate-la.js', "function dep(inf, cls, stem, ppp) { return rec(inf, { 'class': cls, stem: stem, ppp: ppp, deponent: true, defective: { tenses: NOT_BUILT } }); }", "function dep(inf, cls, stem, ppp) { return rec(inf, { 'class': cls, stem: stem, ppp: ppp, deponent: true }); }"],
  ['German bellen gets no ge-', '_shared/conjugate-de.js', "var NOT_PREFIXED = ['beugen', 'beichten', 'entern'];", "var NOT_PREFIXED = [];"],
  ['German beißen is weak', '_shared/conjugate-de.js', "strong('beißen', 'biss', 'gebissen');", "rec('beißen', {});"],
  ['German entgegen- is not a prefix', '_shared/conjugate-de.js', "'auseinander', 'entgegen', ", "'auseinander', "],
  ['Latin ducere compounds are gone', '_shared/conjugate-la.js', "pf(R.ducere, ['ab', 'ad',", "pf(R.ducere, ['xx',"],
  ['Latin a prefix does not carry the lexical stem', '_shared/conjugate.js', "if (rec.stem != null) out.stem = prefix + rec.stem;", ""],
  ['Latin mittere prefix com-', '_shared/conjugate-la.js', "pf(R.mittere, ['ad', 'com',", "pf(R.mittere, ['ad', 'con',"],
  ['Latin conficere keeps the short a', '_shared/conjugate-la.js', "io('conficere', 'confēc')", "io('conficere', 'confec')"],
  ['079 irregulars: a verb loses a form in the engine', '_shared/conjugate-es.js', "present: pr('soy eres es somos sois son')", "present: pr('soy eres es somos sois sois')"],
  ['a derived tense keeps duplicates', '_shared/conjugate.js', "if (c.forms.indexOf(j.text) < 0) c.forms.push(j.text);", "c.forms.push(j.text);"],
  // AI-27 P3e: a joined pronoun, a negative command, the compound subjunctives, the dative reflexive, Konjunktiv II, the ge- rule, Latin's perfect passive and imperative
  ['es a joined pronoun gets no written accent', '_shared/conjugate-es.js', "var mark = natural !== at || hiatus;", "var mark = hiatus;"],
  ['es a joined pronoun gets an accent it does not need', '_shared/conjugate-es.js', "var mark = natural !== at || hiatus;", "var mark = true;"],
  ['es vosotros keeps its d before os', '_shared/conjugate-es.js', "if (slot === 4) drop = 'd';", "if (slot === 4) drop = '';"],
  ['es nosotros keeps its s before nos', '_shared/conjugate-es.js', "if (slot === 3) drop = 's';", "if (slot === 3) drop = '';"],
  ['es irse has iros for idos', '_shared/conjugate-es.js', "if (slot === 4 && f === 'id') return 'idos';", ""],
  ['es the pluperfect borrows the present', '_shared/conjugate-es.js', "kind: 'compound', compound: { auxiliary: 'haber', tense: 'imperfect' } }", "kind: 'compound', compound: { auxiliary: 'haber', tense: 'present' } }"],
  ['es the pluperfect subjunctive borrows the present subjunctive', '_shared/conjugate-es.js', "compound: { auxiliary: 'haber', tense: 'imperfect-subjunctive' }", "compound: { auxiliary: 'haber', tense: 'subjunctive' }"],
  ['es the infinitive takes the wrong pronoun', '_shared/conjugate-es.js', "return joinClitic(f, pron, drop);", "return joinClitic(f, ctx.p.reflexivePronouns[2], drop);"],
  ['the pronoun is put in front and on the end both', '_shared/conjugate.js', "if (!placed && ctx.reflexive && ctx.p.reflexivePronouns) {", "if (ctx.reflexive && ctx.p.reflexivePronouns) {"],
  ['fr ne is not elided', '_shared/conjugate-fr.js', `se: "s'", ne: "n'" },`, `se: "s'" },`],
  ['fr vous becomes nous after the verb', '_shared/conjugate-fr.js', "{ 1: 'toi', 3: 'nous', 4: 'vous' }[slot]", "{ 1: 'toi', 3: 'nous', 4: 'nous' }[slot]"],
  ['fr the negative command ignores the affirmative one', '_shared/conjugate.js', "if (tdef.negateOf) {", "if (false) {"],
  ['fr the pluperfect takes the présent', '_shared/conjugate-fr.js', "compound: { auxiliary: 'avoir', tense: 'imperfect' } }", "compound: { auxiliary: 'avoir', tense: 'present' } }"],
  ['fr lève toi is wrong, not close', '_shared/conjugate.js', "if (e.indexOf('-') >= 0 && t === e.replace(/-/g, ' ')) return", "if (false && t === e.replace(/-/g, ' ')) return"],
  ['it Lei gets the pronoun on the end', '_shared/conjugate-it.js', "if (slot === 2 || slot === 5) return pron + ' ' + form;", "if (slot === 2 || slot === 5) return form + pron;"],
  ['it fa\' + ti is not doubled', '_shared/conjugate-it.js', "form.slice(0, -1) + pron.charAt(0) + pron", "form.slice(0, -1) + pron"],
  ['it the infinitive keeps its e', '_shared/conjugate-it.js', "return form.replace(/e$/, '') + pron;", "return form + pron;"],
  ['it the trapassato borrows the presente', '_shared/conjugate-it.js', "compound: { auxiliary: 'avere', tense: 'imperfect' } }", "compound: { auxiliary: 'avere', tense: 'present' } }"],
  ['it the congiuntivo trapassato borrows the presente', '_shared/conjugate-it.js', "compound: { auxiliary: 'avere', tense: 'imperfect-subjunctive' } }", "compound: { auxiliary: 'avere', tense: 'subjunctive' } }"],
  ['de kommen gets no umlaut', '_shared/conjugate-de.js', "{ au: 'äu', a: 'ä', o: 'ö', u: 'ü' }", "{ au: 'au', a: 'a', o: 'o', u: 'u' }"],
  ['de brächte is brachte', '_shared/conjugate-de.js', "rec.k2 === 'umlaut' ? umlaut(x) : x", "x"],
  ['de the dative pronouns are the accusative ones', '_shared/conjugate-de.js', "reflexivePronounsDative: ['mir', 'dir', 'sich', 'uns', 'euch', 'sich'],", "reflexivePronounsDative: ['mich', 'dich', 'sich', 'uns', 'euch', 'sich'],"],
  ['de sich merken is accusative', '_shared/conjugate-de.js', "dativeVerbs: ['vornehmen', 'merken', ", "dativeVerbs: ['vornehmen', "],
  ['de a record cannot be dative', '_shared/conjugate.js', "if (reflexive && rec && rec.dative) dative = true;", ""],
  ['de the marked dative is not read', '_shared/conjugate-de.js', "dativePrefixes: ['sich (dat.) ',", "dativePrefixesX: ['sich (dat.) ',"],
  ['de the ge- rule has no onsets', '_shared/conjugate-de.js', "return !!m && ONSET.test(m[1]) && NOT_PREFIXED.indexOf(inf) < 0;", "return !!m && NOT_PREFIXED.indexOf(inf) < 0;"],
  ['de beugen is prefixed', '_shared/conjugate-de.js', "var NOT_PREFIXED = ['beugen', 'beichten', 'entern'];", "var NOT_PREFIXED = ['beichten', 'entern'];"],
  ['de the second stehen form is lost', '_shared/conjugate-de.js', "if (rec.k2alt) f.push(rec.k2alt + e);", ""],
  ['la the perfect passive participle has no macron', '_shared/conjugate-la.js', "if (ctx.cls === 'a') return ctx.stem + 'ātus';", "if (ctx.cls === 'a') return ctx.stem + 'atus';"],
  ['la the perfect passive plural is amātus', '_shared/conjugate-la.js', "agreementPlural: [/us$/, 'ī'],", "agreementPlural: [/us$/, 'us'],"],
  ['la the participle goes after sum', '_shared/conjugate.js', "cd.partFirst ? part + ' ' + ac.forms[0] : ac.forms[0] + ' ' + part", "ac.forms[0] + ' ' + part"],
  ['la a deponent perfect is the perfect stem', '_shared/conjugate-la.js', "kind: 'simple', deponentAs: 'perfect-passive', strongEndings", "kind: 'simple', strongEndings"],
  ['la a deponent pluperfect is the perfect stem', '_shared/conjugate-la.js', "deponentAs: 'pluperfect-passive', ", ""],
  ['la a deponent future perfect is the perfect stem', '_shared/conjugate-la.js', "deponentAs: 'future-perfect-passive', ", ""],
  ['la a deponent future perfect uses the present of sum', '_shared/conjugate-la.js', "deponentAs: 'future-perfect-passive', ", "deponentAs: 'perfect-passive', "],
  ['la a deponent participle is guessed from its class', '_shared/conjugate-la.js', "if (rec.deponent) return '';", ""],
  ['la locūtus is loquūtus', '_shared/conjugate-la.js', "dep('loqui', 'c', 'loqu', 'locūtus')", "dep('loqui', 'c', 'loqu', 'loquūtus')"],
  ['la mortuus is mortus', '_shared/conjugate-la.js', "'mor', 'mortuus')", "'mor', 'mortus')"],
  ['la a deponent perfect is not built', '_shared/conjugate-la.js', "var NOT_BUILT = ['present-subjunctive',", "var NOT_BUILT = ['perfect', 'pluperfect', 'future-perfect', 'present-subjunctive',"],
  ['la a deponent has a perfect passive', '_shared/conjugate-la.js', "'future-passive'].concat(PERFPASS);\n  function dep", "'future-passive'];\n  function dep"],
  ['la dūc is dūce', '_shared/conjugate-la.js', "R.ducere.forms = { imperative: { 1: 'dūc' } };", ""],
  ['la a deponent imperative is active', '_shared/conjugate-la.js', "deponentEndings: {", "deponentEndingsX: {"],
  ['la future imperative of the first conjugation', '_shared/conjugate-la.js', "a: ['', 'ātō', 'ātō', '', 'ātōte', 'antō']", "a: ['', 'ātō', 'ātō', '', 'ātōte', 'ātō']"],
  ['la future imperative third person plural of the third conjugation', '_shared/conjugate-la.js', "c: ['', 'itō', 'itō', '', 'itōte', 'untō']", "c: ['', 'itō', 'itō', '', 'itōte', 'antō']"],
  ['la future imperative of the -io verbs', '_shared/conjugate-la.js', "io: ['', 'itō', 'itō', '', 'itōte', 'iuntō']", "io: ['', 'itō', 'itō', '', 'itōte', 'untō']"],
  ['la future imperative of esse', '_shared/conjugate-la.js', "{ 1: 'estō', 2: 'estō', 4: 'estōte', 5: 'suntō' }", "{ 1: 'estō', 2: 'estō', 4: 'estōte', 5: 'sintō' }"],
  ['la future imperative of ire', '_shared/conjugate-la.js', "5: 'euntō'", "5: 'iuntō'"],
  ['la future imperative of dare', '_shared/conjugate-la.js', "{ 1: 'datō', 2: 'datō', 4: 'datōte', 5: 'dantō' }", "{ 1: 'dātō', 2: 'dātō', 4: 'dātōte', 5: 'dantō' }"],
  ['la a deponent future imperative has no vōs', '_shared/conjugate-la.js', "deponentNone: [0, 3, 4],", "deponentNone: [0, 3],"],
  ['la a deponent future imperative is passive', '_shared/conjugate-la.js', "a: ['', 'ātor', 'ātor', '', '', 'antor']", "a: ['', 'ātō', 'ātō', '', '', 'antō']"],
  ['la posse gets a future imperative', '_shared/conjugate-la.js', "PERFPASS, ['imperative', 'future-imperative']) }, forms: { 'present-subjunctive': pr('possim", "PERFPASS, ['imperative']) }, forms: { 'present-subjunctive': pr('possim"],
  ['la future imperative of ego is empty', '_shared/conjugate-la.js', "kind: 'simple', none: [0, 3],\n        deponentNone", "kind: 'simple', none: [3],\n        deponentNone"],
  ['engine: a deponent gap is ignored', '_shared/conjugate.js', "(rec.deponent && tdef.deponentNone) || tdef.none", "tdef.none"],
  ['German reflexive imperative loses its pronoun', '_shared/conjugate-de.js', "mood: 'imperative', kind: 'simple', boot: [1], none: [0, 2], attach: true,", "mood: 'imperative', kind: 'simple', boot: [1], none: [0, 2], noReflexive: true,"],
  ['German reflexive imperative wir puts the pronoun before wir', '_shared/conjugate-de.js', "(slot === 3 || slot === 5) ? 2 : 1", "1"],
  ['German reflexive imperative ignores the dative', '_shared/conjugate-de.js', "var rp = ctx.dative ? ctx.p.reflexivePronounsDative : ctx.p.reflexivePronouns;", "var rp = ctx.p.reflexivePronouns;"],
  ['la the imperative plural of the third conjugation is -ete', '_shared/conjugate-la.js', "c: ['', 'e', '', '', 'ite', ''],\n          io:", "c: ['', 'e', '', '', 'ete', ''],\n          io:"]
];

// the check sheet for the language teacher (print-corpus.mjs)
function sheetChecks() {
  const f = [];
  const { loadEngine, corpusVerbs, checkSheet } = corpus;
  const C = loadEngine();
  for (const lang of ['es', 'fr', 'de', 'it', 'la']) {
    const verbs = corpusVerbs(C, lang);
    const html = checkSheet(C, lang, verbs);
    const pages = html.split('<section>').length - 1;
    if (pages !== verbs.length) f.push(`${lang} sheet: ${pages} pages for ${verbs.length} verbs`);
    if (verbs.length < (lang === 'es' ? 60 : lang === 'fr' ? 50 : lang === 'la' ? 55 : 70)) f.push(`${lang} sheet lists only ${verbs.length} verbs`);
    if ((html.match(/UNREVIEWED/g) || []).length !== pages) f.push(`${lang} sheet: not every page says UNREVIEWED`);
    if ((html.match(/Read by:/g) || []).length !== pages) f.push(`${lang} sheet: not every page has a line to sign`);
    for (const must of { es: ['tener', 'pensar', 'llover', 'conocer', 'levantar'], fr: ['être', 'acheter', 'payer', 'mourir', 'falloir', 'manger'], de: ['sein', 'fahren', 'aufmachen', 'ankommen', 'öffnen', 'sammeln'], it: ['essere', 'finire', 'cercare', 'mangiare', 'andare', 'dormire'], la: ['esse', 'amare', 'regere', 'capere', 'audire', 'ire'] }[lang]) {
      if (!verbs.includes(must)) f.push(`${lang} sheet leaves out ${must}`);
    }
  }
  const one = checkSheet(C, 'es', ['tener']);
  if (!/tengo/.test(one) || !/Participle: <b>tenido/.test(one) || !/Gerund: <b>teniendo/.test(one)) f.push('the sheet for tener does not show its forms');
  if (!/<sup>irr tener<\/sup>/.test(one)) f.push('the sheet does not tag an irregular form with its rule');
  if (!/More tenses/.test(one) || !/Command \(affirmative\)/.test(one) || !/mantén/.test(checkSheet(C, 'es', ['mantener']))) f.push('the sheet does not print the tenses beyond the six');
  if (!/not on the pattern list/.test(checkSheet(C, 'es', ['zumbar']))) f.push('the sheet does not mark an unknown verb');
  return f;
}

let failures = [];
const note = (label, list) => { for (const f of list) failures.push(label + ': ' + f); };
note('parity', parity(load()));
note('suite', suite(load()));
note('sheet', sheetChecks());

let broken = 0;
for (const [label, file, from, to] of BROKEN) {
  let win;
  try { win = load({ file, from, to }); } catch (e) { failures.push(`broken copy "${label}" could not be made: ${e.message}`); continue; }
  let caught = false;
  try { caught = parity(win).length + suite(win).length > 0; } catch { caught = true; }
  if (!caught) failures.push(`broken copy "${label}" passed the suite`); else broken++;
}

if (failures.length) {
  console.error(`conjugate: ${failures.length} failure(s)`);
  for (const f of failures.slice(0, 60)) console.error('  FAIL ' + f);
  process.exit(1);
}
console.log(`conjugate: ok (079 parity 132 forms + 41 tables; ${BROKEN.length} broken copies all caught)`);
void broken;
