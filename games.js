/* ============================================================
   Игровой зал InWords: пазлы-алфавиты (японский/корейский)
   Механика: верный ответ -> кусочек пазла; собрал 4x6 -> картинка
   + фанфар; прогресс наград в localStorage.
   ============================================================ */
(function(){
'use strict';

var A = window.HSKAPI;
if(!A){ return; }
var esc = A.esc, speak = A.speak;

var LS_KEY = 'inwords-games-v1';
var COLS = 4, ROWS = 6, TOTAL = COLS*ROWS;   // 24 кусочка

/* ---------------- данные алфавитов ---------------- */
/* хирагана/катакана: r — чтение, ru — как читать по-русски,
   h/k — глиф, a — мнемоника-образ (ассоциация) */
var KANA = [
 {r:'a',  ru:'а',  h:'あ', k:'А', a:'Аня'},
 {r:'i',  ru:'и',  h:'い', k:'イ', a:'Игла'},
 {r:'u',  ru:'у',  h:'う', k:'ウ', a:'Утка'},
 {r:'e',  ru:'э',  h:'え', k:'エ', a:'Эскимо'},
 {r:'o',  ru:'о',  h:'お', k:'オ', a:'Оля'},
 {r:'ka', ru:'ка', h:'か', k:'カ', a:'Кабан'},
 {r:'ki', ru:'ки', h:'き', k:'キ', a:'Кинжал'},
 {r:'ku', ru:'ку', h:'く', k:'ク', a:'Кубик'},
 {r:'ke', ru:'ке', h:'け', k:'ケ', a:'Кенгуру'},
 {r:'ko', ru:'ко', h:'こ', k:'コ', a:'Кот'},
 {r:'sa', ru:'са', h:'さ', k:'サ', a:'Сабля'},
 {r:'shi',ru:'ши', h:'し', k:'シ', a:'Шило'},
 {r:'su', ru:'су', h:'す', k:'ス', a:'Суси'},
 {r:'se', ru:'се', h:'せ', k:'セ', a:'Седло'},
 {r:'so', ru:'со', h:'そ', k:'ソ', a:'Сова'},
 {r:'ta', ru:'та', h:'た', k:'タ', a:'Тарелка'},
 {r:'chi',ru:'чи', h:'ち', k:'チ', a:'Часы'},
 {r:'tsu',ru:'цу', h:'つ', k:'ツ', a:'Цунами'},
 {r:'te', ru:'те', h:'て', k:'テ', a:'Телега'},
 {r:'to', ru:'то', h:'と', k:'ト', a:'Топор'},
 {r:'na', ru:'на', h:'な', k:'ナ', a:'Нитка'},
 {r:'ni', ru:'ни', h:'に', k:'ニ', a:'Нива'},
 {r:'nu', ru:'ну', h:'ぬ', k:'ヌ', a:'Нутрия'},
 {r:'ne', ru:'не', h:'ね', k:'ネ', a:'Нора'},
 {r:'no', ru:'но', h:'の', k:'ノ', a:'Носик'},
 {r:'ha', ru:'ха', h:'は', k:'ハ', a:'Хата'},
 {r:'hi', ru:'хи', h:'ひ', k:'ヒ', a:'Улыбка'},
 {r:'fu', ru:'фу', h:'ふ', k:'フ', a:'Фуражка'},
 {r:'he', ru:'хе', h:'へ', k:'ヘ', a:'Хребет'},
 {r:'ho', ru:'хо', h:'ほ', k:'ホ', a:'Хомяк'},
 {r:'ma', ru:'ма', h:'ま', k:'マ', a:'Мачта'},
 {r:'mi', ru:'ми', h:'み', k:'ミ', a:'Миска'},
 {r:'mu', ru:'му', h:'む', k:'ム', a:'Муха'},
 {r:'me', ru:'ме', h:'め', k:'メ', a:'Меч'},
 {r:'mo', ru:'мо', h:'も', k:'モ', a:'Морковка'},
 {r:'ya', ru:'я',  h:'や', k:'ヤ', a:'Ягодка'},
 {r:'yu', ru:'ю',  h:'ゆ', k:'ユ', a:'Юла'},
 {r:'yo', ru:'ё',  h:'よ', k:'ヨ', a:'Ёлка'},
 {r:'ra', ru:'ра', h:'ら', k:'ラ', a:'Рапира'},
 {r:'ri', ru:'ри', h:'り', k:'リ', a:'Линия'},
 {r:'re', ru:'рэ', h:'れ', k:'レ', a:'Рельса'},
 {r:'ru', ru:'ру', h:'る', k:'ル', a:'Рука'},
 {r:'ro', ru:'ро', h:'ろ', k:'ロ', a:'Рот'},
 {r:'wa', ru:'ва', h:'わ', k:'Ва', a:'Волна'},
 {r:'wo', ru:'во', h:'を', k:'ヲ', a:'Вокзал'},
 {r:'n',  ru:'н',  h:'ん', k:'ン', a:'Нос'}
];

/* хангыль: 40 букв = 14 согласных + 5 двойных + 10 базовых гласных
   + 11 составных гласных/дифтонгов.
   g — глиф, ru — название (рус. + звук латиницей), a — мнемоника,
   gr — группа */
var HANGUL = [
 /* --- согласные 자음 (14) --- */
 {g:'ㄱ', ru:'киук (g)',   a:'Гвоздь',            gr:'согласные'},
 {g:'ㄴ', ru:'ний (n)',    a:'Ноготь',            gr:'согласные'},
 {g:'ㄷ', ru:'дигёк (d)',  a:'Дверь',             gr:'согласные'},
 {g:'ㄹ', ru:'рий (r)',    a:'Лестница',          gr:'согласные'},
 {g:'ㅁ', ru:'мий (m)',    a:'Окно',              gr:'согласные'},
 {g:'ㅂ', ru:'пий (b)',    a:'Бутылка',           gr:'согласные'},
 {g:'ㅅ', ru:'сиот (s)',   a:'Шатёр',             gr:'согласные'},
 {g:'ㅇ', ru:'ийенг (ng)', a:'Пуговица',          gr:'согласные'},
 {g:'ㅈ', ru:'джий (j)',   a:'Стрелка',           gr:'согласные'},
 {g:'ㅊ', ru:'чхий (ch)',  a:'Стрелка с чертой',  gr:'согласные'},
 {g:'ㅋ', ru:'кхий (k)',   a:'Кувшин',            gr:'согласные'},
 {g:'ㅌ', ru:'тхий (t)',   a:'Флаг',              gr:'согласные'},
 {g:'ㅍ', ru:'пхий (p)',   a:'Парус',             gr:'согласные'},
 {g:'ㅎ', ru:'хий (h)',    a:'Человек с руками',  gr:'согласные'},
 /* --- двойные согласные 쌍자음 (5) --- */
 {g:'ㄲ', ru:'ккиук (kk)',   a:'Двойной гвоздь',    gr:'двойные'},
 {g:'ㄸ', ru:'ттигёк (tt)',  a:'Двойная дверь',     gr:'двойные'},
 {g:'ㅃ', ru:'ппий (pp)',    a:'Двойная бутылка',   gr:'двойные'},
 {g:'ㅆ', ru:'ссииот (ss)',  a:'Двойной шатёр',     gr:'двойные'},
 {g:'ㅉ', ru:'джжий (jj)',   a:'Двойная стрелка',   gr:'двойные'},
 /* --- базовые гласные 모음 (10) --- */
 {g:'ㅏ', ru:'а (a)',        a:'Стрелка вправо',    gr:'гласные'},
 {g:'ㅓ', ru:'эо (eo)',      a:'Стрелка влево',     gr:'гласные'},
 {g:'ㅗ', ru:'о (o)',        a:'Человек над чертой',gr:'гласные'},
 {g:'ㅜ', ru:'у (u)',        a:'Человек под чертой',gr:'гласные'},
 {g:'ㅡ', ru:'ъ (eu)',       a:'Река',              gr:'гласные'},
 {g:'ㅣ', ru:'и (i)',        a:'Единица',           gr:'гласные'},
 {g:'ㅑ', ru:'я (ya)',       a:'Двойная стрелка вправо', gr:'гласные'},
 {g:'ㅕ', ru:'йэо (yeo)',    a:'Двойная стрелка влево',  gr:'гласные'},
 {g:'ㅛ', ru:'йо (yo)',      a:'Ёлка над чертой',   gr:'гласные'},
 {g:'ㅠ', ru:'ю (yu)',       a:'Юла под чертой',    gr:'гласные'},
 /* --- составные гласные и дифтонги (11) --- */
 {g:'ㅐ', ru:'аэ (ae)',      a:'Дверь',             gr:'составные'},
 {g:'ㅒ', ru:'йаэ (yae)',    a:'Ворота',            gr:'составные'},
 {g:'ㅔ', ru:'э (e)',        a:'Флаг',              gr:'составные'},
 {g:'ㅖ', ru:'йэ (ye)',      a:'Двойной флаг',      gr:'составные'},
 {g:'ㅘ', ru:'ва (wa)',      a:'Ванна',             gr:'составные'},
 {g:'ㅙ', ru:'вэ (wae)',     a:'Веер',              gr:'составные'},
 {g:'ㅚ', ru:'ö (oe)',      a:'Окошко',            gr:'составные'},
 {g:'ㅝ', ru:'во (wo)',      a:'Волк',              gr:'составные'},
 {g:'ㅞ', ru:'ве (we)',      a:'Венок',             gr:'составные'},
 {g:'ㅟ', ru:'ви (wi)',      a:'Вилка',             gr:'составные'},
 {g:'ㅢ', ru:'ый (ui)',      a:'Качели',            gr:'составные'}
];

/* как показать/озвучить букву: для хангыля отдельной согласной/гласной
   в корейском TTS звучит лучше слог с «а» (ㄱ → 가 «га», ㅏ → 아 «а») */
var HANG_DEMO = {
  'ㄱ':'가','ㄴ':'나','ㄷ':'다','ㄹ':'라','ㅁ':'마','ㅂ':'바','ㅅ':'사','ㅇ':'아',
  'ㅈ':'자','ㅊ':'차','ㅋ':'카','ㅌ':'타','ㅍ':'파','ㅎ':'하',
  'ㄲ':'까','ㄸ':'따','ㅃ':'빠','ㅆ':'싸','ㅉ':'짜',
  'ㅏ':'아','ㅓ':'어','ㅗ':'오','ㅜ':'우','ㅡ':'으','ㅣ':'이',
  'ㅑ':'야','ㅕ':'여','ㅛ':'요','ㅠ':'유','ㅐ':'애','ㅒ':'얘','ㅔ':'에','ㅖ':'예',
  'ㅘ':'와','ㅙ':'왜','ㅚ':'외','ㅝ':'워','ㅞ':'웨','ㅟ':'위','ㅢ':'의'
};
var ALPHABETS = {
  hira: {name:'Хирагана', sub:'японский · чтение', lang:'ja', flag:'flags/jp.png', glyphs:function(x){ return x.h; }, say:function(x){ return x.h; }, items:KANA},
  kata: {name:'Катакана', sub:'японский · чтение', lang:'ja', flag:'flags/jp.png', glyphs:function(x){ return x.k; }, say:function(x){ return x.k; }, items:KANA},
  hang: {name:'Хангыль',  sub:'корейский · названия букв + звук', lang:'ko', flag:'flags/kr.png', glyphs:function(x){ return x.g; }, say:function(x){ return HANG_DEMO[x.g] || x.g; }, items:HANGUL,
         detail:'14 согласных + 10 гласных + 5 двойных + 11 составных = 40 букв'}
};

/* ---------------- награды (SVG) ---------------- */
function awardSVG(i){
  var s = [
  /*1 — кот под сакурой */ '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#FFF3C4"/><circle cx="80" cy="20" r="14" fill="#F8BBD0"/><circle cx="66" cy="30" r="12" fill="#F48FB1"/><circle cx="88" cy="34" r="11" fill="#F8BBD0"/><rect x="10" y="14" width="40" height="5" rx="2" fill="#8D6E63"/><ellipse cx="45" cy="72" rx="24" ry="20" fill="#FF9F43"/><circle cx="45" cy="48" r="17" fill="#FF9F43"/><path d="M32 36 L36 48 L26 46 Z" fill="#FF9F43"/><path d="M58 36 L54 48 L64 46 Z" fill="#FF9F43"/><circle cx="39" cy="47" r="2.5" fill="#3E2723"/><circle cx="51" cy="47" r="2.5" fill="#3E2723"/><path d="M45 52 l-3 3 h6 z" fill="#E57373"/><path d="M45 55 q-5 4 -9 1 M45 55 q5 4 9 1" stroke="#3E2723" stroke-width="1.4" fill="none"/><ellipse cx="66" cy="80" rx="12" ry="5" fill="#FF9F43"/></svg>',
  /*2 — ракета */ '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#DCEFFB"/><circle cx="20" cy="24" r="2" fill="#90CAF9"/><circle cx="82" cy="70" r="2.5" fill="#90CAF9"/><circle cx="70" cy="16" r="1.8" fill="#90CAF9"/><path d="M50 12 C62 26 64 46 60 62 L40 62 C36 46 38 26 50 12 Z" fill="#EF5350"/><path d="M50 12 C55 20 57 28 58 34 L42 34 C43 28 45 20 50 12 Z" fill="#ECEFF1"/><circle cx="50" cy="42" r="7" fill="#4FC3F7" stroke="#37474F" stroke-width="2"/><path d="M40 62 L28 76 L40 72 Z" fill="#EF5350"/><path d="M60 62 L72 76 L60 72 Z" fill="#EF5350"/><path d="M44 64 Q50 92 56 64 Z" fill="#FFB300"/><path d="M46 64 Q50 82 54 64 Z" fill="#FFE082"/></svg>',
  /*3 — пагода */ '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#E0F2F1"/><circle cx="78" cy="20" r="11" fill="#FFCC80"/><path d="M50 8 L56 20 H44 Z" fill="#D84315"/><rect x="47" y="20" width="6" height="8" fill="#FDD835"/><path d="M50 26 L72 44 H28 Z" fill="#E53935"/><rect x="38" y="44" width="24" height="8" fill="#FFF3E0"/><path d="M50 50 L76 68 H24 Z" fill="#E53935"/><rect x="34" y="68" width="32" height="8" fill="#FFF3E0"/><path d="M50 74 L82 94 H18 Z" fill="#E53935"/><rect x="46" y="82" width="8" height="12" fill="#6D4C41"/><rect x="14" y="94" width="72" height="4" fill="#A5D6A7"/></svg>',
  /*4 — дракон */ '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#FFE0B2"/><path d="M14 70 Q22 44 44 46 Q66 48 66 32 Q66 20 78 20 Q92 20 90 34 Q88 46 74 48 Q70 64 52 66 Q34 68 30 82 Q28 90 18 86 Q10 82 14 70 Z" fill="#66BB6A"/><path d="M44 46 Q40 34 48 28 L52 36 Z" fill="#43A047"/><circle cx="76" cy="30" r="3" fill="#FFF" /><circle cx="76" cy="30" r="1.5" fill="#3E2723"/><path d="M84 38 q6 2 8 6" stroke="#2E7D32" stroke-width="2" fill="none"/><path d="M30 82 q-8 6 -14 2" stroke="#2E7D32" stroke-width="3" fill="none"/><path d="M52 56 l6 4 -7 3 z" fill="#FFF176"/><circle cx="40" cy="60" r="3" fill="#A5D6A7"/></svg>',
  /*5 — чайник */ '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#EDE7F6"/><path d="M46 22 q-3 -8 3 -12 M56 22 q3 -8 -3 -12" stroke="#B0BEC5" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M28 46 q0 -12 22 -12 h14 q22 0 22 14 v18 q0 16 -20 16 H46 q-18 0 -18 -14 Z" fill="#7E57C2"/><path d="M84 50 q12 2 10 14 q-2 10 -14 8" stroke="#7E57C2" stroke-width="7" fill="none"/><path d="M28 52 q-14 -4 -18 8" stroke="#7E57C2" stroke-width="7" fill="none"/><rect x="44" y="28" width="20" height="6" rx="3" fill="#5E35B1"/><circle cx="54" cy="24" r="5" fill="#5E35B1"/><ellipse cx="54" cy="64" rx="14" ry="9" fill="#D1C4E9"/><rect x="20" y="84" width="66" height="5" rx="2" fill="#9575CD"/></svg>',
  /*6 — Фудзи */ '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#FCE4EC"/><circle cx="74" cy="24" r="13" fill="#EF5350"/><path d="M14 86 L44 34 L62 52 L72 40 L90 86 Z" fill="#5C6BC0"/><path d="M44 34 L52 48 L46 52 L40 46 L34 52 L28 46 Z" fill="#FFF"/><path d="M62 52 L67 46 L72 40 L77 50 L70 54 Z" fill="#FFF"/><rect x="8" y="86" width="84" height="6" fill="#81C784"/><path d="M18 86 q4 -10 8 0 M76 86 q4 -12 8 0" fill="#66BB6A"/></svg>'
  ];
  return s[i % s.length];
}

/* ---------------- состояние ---------------- */
function loadState(){
  try{ return JSON.parse(localStorage.getItem(LS_KEY)) || {}; }catch(e){ return {}; }
}
function saveState(st){
  try{ localStorage.setItem(LS_KEY, JSON.stringify(st)); }catch(e){}
}
function awards(st, key){ return (st.awards && st.awards[key]) || 0; }

/* статистика по каждой игре: {plays, ok, bad} — для экрана «Статистика».
   ok — верные ответы/ходы, bad — ошибки; точность = ok / (ok + bad). */
function gsAdd(key, ok, bad, extra){
  var st = loadState();
  st.gs = st.gs || {};
  var g = st.gs[key] || {plays:0, ok:0, bad:0};
  g.plays = (g.plays || 0) + 1;
  g.ok = (g.ok || 0) + (ok || 0);
  g.bad = (g.bad || 0) + (bad || 0);
  g.last = Date.now();
  if(extra) for(var k in extra){ if(extra.hasOwnProperty(k)) g[k] = extra[k]; }
  st.gs[key] = g;
  saveState(st);
  return g;
}
function accPct(g){
  if(!g) return 0;
  var t = (g.ok || 0) + (g.bad || 0);
  return t ? Math.round((g.ok || 0) / t * 100) : 0;
}
function bumpParties(){
  var st = loadState();
  st.parties = (st.parties || 0) + 1;
  saveState(st);
}
/* слабые слова: копим ошибки по словам/буквам из всех игр (st.weak[key] = {n, label, game}) */
function markWeak(key, label, game){
  if(!key) return;
  var st = loadState();
  st.weak = st.weak || {};
  var w = st.weak[key] || {n:0, label:label || key};
  w.n = (w.n || 0) + 1;
  if(label) w.label = label;
  w.game = game || w.game || '';
  w.last = Date.now();
  st.weak[key] = w;
  saveState(st);
}
function weakTop(st, n){
  var w = (st && st.weak) || {}, arr = [];
  for(var k in w){ if(w.hasOwnProperty(k) && w[k] && w[k].n) arr.push(w[k]); }
  arr.sort(function(a, b){ return b.n - a.n; });
  return arr.slice(0, n || 3);
}

/* ---------------- «Выученные слова» ----------------
   Слово становится выученным, когда в каждом режиме и каждой мини-игре,
   где оно может встретиться, набрано 20 верных ответов подряд.
   Ошибка в слове в этом режиме сбрасывает его счётчик серии.
   Храним в inwords-games-v1: st.learn[lang][text] = {t, rd, r, s:{режим:серия}, req:[...], at, doneAt}. */
var LEARN_NEED = 20;
var LEARN_MAIN = {
  cn: ['cards','quiz','sentence','dictation','match','amatch','classifier','write','wordwork'],
  ja: ['cards','quiz','dictation','match','amatch','classifier','write'],
  ko: ['cards','quiz','dictation','match','amatch','classifier','write']
};
var LEARN_EXTRA_CN = ['jump','snake','gmatch','dress','mah','holes','grid','hskpz'];
var LEARN_MODE_META = {
  cards:['🃏','Карточки'], quiz:['❓','Викторина'], sentence:['🔍','В предложении'],
  dictation:['🎧','Диктовка'], match:['🔗','Сопоставление'], amatch:['🔊','Аудио-викторина'],
  classifier:['🏷','Классификатор'], write:['✍️','Написание'], wordwork:['🧩','Со словом'],
  jump:['🏃','Прыжки'], snake:['🐍','Змейка'], gmatch:['🔗','Сопоставление (зал)'],
  dress:['👕','Одень героя'], mah:['🀄','Маджонг-слова'], holes:['🕳️','Лунки тем'],
  grid:['🔎','Сетка иероглифов'], hskpz:['🧩','Пазлы HSK']
};
var learnByN = null;
function learnWordByN(n){
  if(!learnByN){
    learnByN = {};
    var D = window.INWORDS_DATA;
    if(D && D.topics){
      for(var ti = 0; ti < D.topics.length; ti++){
        var ws = D.topics[ti].w || [];
        for(var i = 0; i < ws.length; i++){
          if(ws[i] && ws[i].n != null && !learnByN[ws[i].n]) learnByN[ws[i].n] = ws[i];
        }
      }
    }
  }
  return learnByN[n] || null;
}
/* ref: номер слова в словаре (n), объект слова, или строка-текст (+ meta {rd, r}) */
function learnInfo(lang, ref, meta){
  var w = null, text = '', rd = '', r = '';
  if(typeof ref === 'number'){ w = learnWordByN(ref); }
  else if(typeof ref === 'string'){ text = ref; }
  else if(ref && typeof ref === 'object'){
    if(ref.h || ref.ja || ref.ko) w = ref;
    else text = ref.text || '';
  }
  if(w){
    r = w.r || '';
    if(lang === 'cn'){ text = wChars(w); rd = w.p || ''; }
    else{
      var s = String((lang === 'ja' ? w.ja : w.ko) || '');
      var i = s.indexOf(' - ');
      var main = i > 0 ? s.slice(0, i) : s;
      rd = i > 0 ? s.slice(i + 3) : '';
      text = main.replace(/（[^）]*）/g, '').replace(/\([^)]*\)/g, '').trim();
    }
  }
  if(meta){
    if(!text && meta.text) text = meta.text;
    if(!rd && meta.rd) rd = meta.rd;
    if(!r && meta.r) r = meta.r;
  }
  return {text:String(text || '').trim(), rd:String(rd || '').trim(), r:String(r || '').trim()};
}
/* какие режимы и мини-игры доступны слову (зависят от пулов игр и целевых слов «Одень героя») */
var learnSetsCache = null;
function learnSets(){
  if(learnSetsCache) return learnSetsCache;
  var S = {gmatch:{}, snake:{}, mah:{}, jump:{}, grid:{}, holes:{}, hskpz:{}, dress:{cn:{}, ja:{}, ko:{}}};
  var i, w, s, arr;
  try{
    arr = A.pools(2).cum;
    for(i = 0; i < arr.length; i++){
      w = arr[i]; s = wChars(w);
      if(!s || !w.r) continue;
      S.gmatch[s] = 1;
      if(s.length >= 2 && s.length <= 4) S.snake[s] = 1;
      if(s.length === 2 && s === String(w.h || '').trim() && w.p) S.mah[s] = 1;
    }
    arr = A.pools(3).cum;
    for(i = 0; i < arr.length; i++){ s = wChars(arr[i]); if(s) S.jump[s] = 1; }
    arr = A.pools(6).cum;
    for(i = 0; i < arr.length; i++){ s = wChars(arr[i]); if(s) S.hskpz[s] = 1; }
  }catch(e){}
  arr = fgWordPool();
  for(i = 0; i < arr.length; i++){ s = wChars(arr[i]); if(s) S.grid[s] = 1; }
  // «Лунки тем»: слово доступно, если при каком-то числе слов на тему оно попадает в темы-кандидаты
  try{
    for(var ni = 0; ni < TH_NEED_OPTS.length; ni++){
      var cands = thCandidates(TH_NEED_OPTS[ni]);
      for(var ci = 0; ci < cands.length; ci++){
        var cws = cands[ci].words;
        for(var wi = 0; wi < cws.length; wi++){ s = wChars(cws[wi]); if(s) S.holes[s] = 1; }
      }
    }
  }catch(e){}
  var seenD = {};
  for(i = 0; i < SCENES.length; i++){
    for(var j = 0; j < SCENES[i].slots.length; j++){
      var key = SCENES[i].slots[j].key;
      if(seenD[key]) continue;
      seenD[key] = 1;
      S.dress.cn[locWord(key, 'cn').txt] = 1;
      S.dress.ja[locWord(key, 'ja').txt] = 1;
      S.dress.ko[locWord(key, 'ko').txt] = 1;
    }
  }
  learnSetsCache = S;
  return S;
}
function learnReq(lang, text){
  var out = (LEARN_MAIN[lang] || LEARN_MAIN.cn).slice();
  if(!text) return out;
  var S = learnSets();
  if(lang === 'cn'){
    for(var i = 0; i < LEARN_EXTRA_CN.length; i++){
      var m = LEARN_EXTRA_CN[i];
      if(m === 'dress'){ if(S.dress.cn[text]) out.push('dress'); }
      else if(S[m] && S[m][text]) out.push(m);
    }
  }else if(S.dress[lang] && S.dress[lang][text]) out.push('dress');
  return out;
}
function learnEntryDoneModes(e){
  var req = (e && e.req) || [], s = (e && e.s) || {}, n = 0;
  for(var i = 0; i < req.length; i++) if((s[req[i]] || 0) >= LEARN_NEED) n++;
  return n;
}
function learnEntryDone(e){
  var req = (e && e.req) || [];
  return req.length > 0 && learnEntryDoneModes(e) >= req.length;
}
function learnEntrySum(e){
  var s = (e && e.s) || {}, n = 0;
  for(var k in s){ if(s.hasOwnProperty(k)) n += Math.min(LEARN_NEED, s[k] || 0); }
  return n;
}
function learnCelebrate(e){
  try{
    if(!e || !document || !document.body) return;
    var old = document.getElementById('lwPop');
    if(old && old.parentNode) old.parentNode.removeChild(old);
    var d = document.createElement('div');
    d.id = 'lwPop'; d.className = 'lw-pop';
    d.innerHTML = '<b>🏅 Выучено слово!</b>' +
      '<span class="lw-pop-main"><span class="lw-pop-w">' + esc(e.t) + '</span>' +
      (e.rd ? ' <i>' + esc(e.rd) + '</i>' : '') + (e.r ? ' — ' + esc(e.r) : '') + '</span>' +
      '<small>20 верных подряд во всех режимах, где оно встречается</small>';
    document.body.appendChild(d);
    setTimeout(function(){ if(d.parentNode) d.parentNode.removeChild(d); }, 4200);
  }catch(err){}
  try{ fanfare(); }catch(err2){}
}
function learnHit(lang, ref, mode, ok, meta){
  if(lang !== 'cn' && lang !== 'ja' && lang !== 'ko') return null;
  var info = learnInfo(lang, ref, meta);
  if(!info.text) return null;
  var req = learnReq(lang, info.text);
  if(!mode || req.indexOf(mode) < 0) return null;
  var st = loadState();
  var map = (st.learn && st.learn[lang]) || {};
  var e = map[info.text], now = Date.now(), fresh = false;
  if(!e){
    if(!ok) return null;
    st.learn = st.learn || {};
    map = st.learn[lang] || (st.learn[lang] = {});
    e = map[info.text] = {t:info.text, rd:info.rd, r:info.r, s:{}, req:req, at:now, doneAt:0};
    fresh = true;
  }
  if(info.rd && !e.rd) e.rd = info.rd;
  if(info.r && !e.r) e.r = info.r;
  if(!e.s) e.s = {};
  if(!e.req || !e.req.length || e.req.join('|') !== req.join('|')) e.req = req;
  var wasDone = !fresh && learnEntryDone(e);
  if(ok){
    var v = e.s[mode] || 0;
    if(v < LEARN_NEED) e.s[mode] = v + 1;
  }else{
    e.s[mode] = 0;
  }
  e.at = now;
  var nowDone = learnEntryDone(e);
  if(nowDone && !wasDone) e.doneAt = now;
  if(!nowDone && wasDone) e.doneAt = 0;
  saveState(st);
  if(nowDone && !wasDone) learnCelebrate(e);
  return {done:nowDone, newly:nowDone && !wasDone, lost:wasDone && !nowDone, entry:e};
}
function learnIsActiveEntry(e){
  return !!e && !learnEntryDone(e) && learnEntrySum(e) > 0;
}
function learnStateMap(lang){
  var st = loadState();
  return (st.learn && st.learn[lang]) || {};
}
/* слова из пула, у которых уже есть прогресс, но они ещё не выучены */
function learnActiveWords(lang, pool){
  var map = learnStateMap(lang), out = [], i;
  for(i = 0; i < pool.length; i++){
    var info = learnInfo(lang, pool[i]);
    var e = info.text && map[info.text];
    if(learnIsActiveEntry(e)) out.push(pool[i]);
  }
  return out;
}
/* стабильная сортировка: слова «в процессе» — первыми (для приоритета в играх) */
function learnPrioritySort(lang, arr, getRef){
  if(!arr || !arr.length) return arr || [];
  var map = learnStateMap(lang), act = [], rest = [], i;
  for(i = 0; i < arr.length; i++){
    var ref = getRef ? getRef(arr[i]) : arr[i];
    var info = learnInfo(lang, ref);
    var e = info.text && map[info.text];
    if(learnIsActiveEntry(e)) act.push(arr[i]); else rest.push(arr[i]);
  }
  return act.concat(rest);
}
/* общее число уникальных слов языка в словаре */
function learnWordTotal(lang){
  learnWordTotal.cache = learnWordTotal.cache || {};
  if(learnWordTotal.cache[lang] != null) return learnWordTotal.cache[lang];
  var D = window.INWORDS_DATA, seen = {}, n = 0;
  if(D && D.topics){
    for(var ti = 0; ti < D.topics.length; ti++){
      var ws = D.topics[ti].w || [];
      for(var i = 0; i < ws.length; i++){
        var info = learnInfo(lang, ws[i]);
        if(info.text && !seen[info.text]){ seen[info.text] = 1; n++; }
      }
    }
  }
  learnWordTotal.cache[lang] = n;
  return n;
}
/* данные для раздела «Выученные слова» в «Статистике» */
function learnPublicEntry(e){
  var req = (e && e.req) || [], s = (e && e.s) || {}, modes = [], done = 0, i;
  for(i = 0; i < req.length; i++){
    var m = req[i], meta = LEARN_MODE_META[m] || ['•', m];
    var v = Math.min(LEARN_NEED, s[m] || 0);
    if(v >= LEARN_NEED) done++;
    modes.push({id:m, ico:meta[0], name:meta[1], v:v, done:v >= LEARN_NEED});
  }
  var sum = 0;
  for(i = 0; i < modes.length; i++) sum += modes[i].v;
  return {t:(e && e.t) || '', rd:(e && e.rd) || '', r:(e && e.r) || '', req:req, modes:modes,
          done:done, total:req.length, complete:req.length > 0 && done >= req.length,
          at:(e && e.at) || 0, doneAt:(e && e.doneAt) || 0, sum:sum, max:req.length * LEARN_NEED};
}
function learnStats(){
  var out = {need:LEARN_NEED, langs:{}}, st = loadState(), all = st.learn || {};
  var keys = ['cn', 'ja', 'ko'];
  for(var ki = 0; ki < keys.length; ki++){
    var lang = keys[ki], map = all[lang] || {}, learned = [], progress = [];
    for(var k in map){
      if(!map.hasOwnProperty(k) || !map[k]) continue;
      var pe = learnPublicEntry(map[k]);
      if(pe.complete) learned.push(pe);
      else if(pe.sum > 0) progress.push(pe);
    }
    learned.sort(function(a, b){ return (b.doneAt || 0) - (a.doneAt || 0); });
    progress.sort(function(a, b){
      var ra = a.max ? a.sum / a.max : 0, rb = b.max ? b.sum / b.max : 0;
      if(rb !== ra) return rb - ra;
      if(b.done !== a.done) return b.done - a.done;
      if(b.sum !== a.sum) return b.sum - a.sum;
      return (b.at || 0) - (a.at || 0);
    });
    out.langs[lang] = {learned:learned, progress:progress, total:learnWordTotal(lang)};
  }
  return out;
}
function learnReset(){
  var st = loadState();
  if(st.learn){ delete st.learn; saveState(st); }
}

/* ---------------- утилиты ---------------- */
function shuffle(a){
  a = a.slice();
  for(var i=a.length-1; i>0; i--){ var j=Math.floor(Math.random()*(i+1)); var t=a[i]; a[i]=a[j]; a[j]=t; }
  return a;
}
function rnd(a){ return a[Math.floor(Math.random()*a.length)]; }

/* фанфар: маленький арпеджио на WebAudio */
function fanfare(){
  try{
    var C = window.AudioContext || window.webkitAudioContext;
    if(!C) return;
    fanfare.ctx = fanfare.ctx || new C();
    var ctx = fanfare.ctx, t = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach(function(f, i){
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'triangle'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t + i*0.12);
      g.gain.exponentialRampToValueAtTime(0.25, t + i*0.12 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i*0.12 + 0.35);
      o.connect(g); g.connect(ctx.destination);
      o.start(t + i*0.12); o.stop(t + i*0.12 + 0.4);
    });
  }catch(e){}
}
/* короткий «блинк» при верном ответе */
function blip(ok){
  try{
    var C = window.AudioContext || window.webkitAudioContext;
    if(!C) return;
    fanfare.ctx = fanfare.ctx || new C();
    var ctx = fanfare.ctx, t = ctx.currentTime;
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(ok?660:220, t);
    if(ok) o.frequency.setValueAtTime(880, t+0.08);
    g.gain.setValueAtTime(0.18, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t+0.18);
    o.connect(g); g.connect(ctx.destination);
    o.start(t); o.stop(t+0.2);
  }catch(e){}
}

/* ---------------- генератор заданий ---------------- */
function makeQuestion(alpha, last){
  var items = alpha.items;
  var w = rnd(items);
  var kind = (last === 'read') ? 'find' : (last === 'read2' ? 'find' : (Math.random()<0.5 ? 'read' : 'find'));
  var opts, answer, prompt, big, what, rom = null;
  if(kind === 'read'){
    // показана буква -> как читается/название (с ромадзи/латиницей)
    var wrong = shuffle(items.filter(function(x){ return x.ru !== w.ru; })).slice(0,3);
    var optText = function(x){ return x.r ? (x.ru + ' / ' + x.r) : x.ru; };
    opts = shuffle([w].concat(wrong)).map(optText);
    answer = optText(w);
    prompt = alpha.lang === 'ko' ? 'Как называется буква?' : 'Как читается буква?';
    what = alpha.lang === 'ko' ? 'буква хангыля' : 'буква';
    big = alpha.glyphs(w);
    kind = 'read2';
  }else{
    // дано чтение/название -> найти букву
    var wrong2 = shuffle(items.filter(function(x){ return x.g !== undefined ? x.g !== w.g : x.h !== w.h; })).slice(0,3);
    opts = shuffle([w].concat(wrong2)).map(alpha.glyphs);
    answer = alpha.glyphs(w);
    prompt = alpha.lang === 'ko' ? 'Найди букву с названием' : 'Найди букву со звуком';
    what = alpha.lang === 'ko' ? 'название буквы' : 'чтение';
    big = w.ru;
    if(alpha.lang === 'ja' && w.r) rom = w.r;     // ромадзи под чтением
    kind = 'find';
  }
  return {kind:kind, prompt:prompt, what:what, big:big, rom:rom, opts:opts, answer:answer, item:w,
          say:alpha.say ? alpha.say(w) : null, sayLang:alpha.lang || 'ja'};
}
function makeQuestionOld(alpha){ /* не используется */ return null; }

/* HSK-вопрос: переиспользуем генератор экзамена из hsk.js (A.makeQ).
   Секции только l/r (письмо wo/wt в пазл не годятся). */
function makeHskQuestion(lv, used){
  lv = lv || (P && P.lv) || 1;
  used = used || (P && P.used) || {};
  var sec = (Math.random() < 0.65) ? 'r' : 'l';
  var type;
  if(sec === 'r'){ type = ['rt','ri','rs','rf'][Math.floor(Math.random()*4)]; }
  else { type = ['lw','lz','ls'][Math.floor(Math.random()*3)]; }
  var q, fc = [];
  try{ fc = learnActiveWords('cn', A.pools(lv).cum); }catch(e){}
  if(fc.length) A.pools.focus = fc;
  try{ q = A.makeQ(sec, type, lv, used); }
  finally{ A.pools.focus = null; }
  var opts = [], answer = null;
  for(var i=0; i<q.opts.length; i++){
    opts.push(q.opts[i].t);
    if(q.opts[i].ok) answer = q.opts[i].t;
  }
  var prompt, what = '', big = null, audio = null, pin = q.pin || '';
  switch(q.type){
    case 'rt':  prompt = 'Как переводится этот иероглиф?';  what = 'иероглиф';
                big = q.shown; if(q.w && q.w.p) pin = q.w.p; break;
    case 'ri':  prompt = 'Какой это иероглиф?';              what = 'перевод';
                big = q.shown; break;
    case 'rs':  prompt = 'Как переводится предложение?';     what = 'предложение';
                big = q.shown; break;
    case 'rf':  prompt = 'Какое слово пропущено?';           what = 'предложение';
                big = q.shown; break;
    case 'lw':  prompt = 'Прослушай и выбери перевод';       what = 'аудио';
                audio = q.audio; break;
    case 'lz':  prompt = 'Прослушай и выбери иероглиф';      what = 'аудио';
                audio = q.audio; break;
    default:    prompt = 'Прослушай и выбери перевод';       what = 'аудио';
                audio = q.audio; break;
  }
  return {kind:'hsk', type:q.type, prompt:prompt, what:what, big:big, pin:pin,
          audio:audio, opts:opts, answer:answer, w:q.w, item:null};
}

/* ---------------- партия ---------------- */
var P = null;   // текущая партия

function startPuzzle(key){
  var alpha = ALPHABETS[key];
  if(!alpha) return;
  var order = shuffle(Array.from({length:TOTAL}, function(_,i){ return i; }));
  P = {key:key, mode:'alpha', alpha:alpha, opened:0, order:order, errors:0, streak:0,
       done:false, lastKind:null, q:null};
  window.__pzP = P;                 // отладочный доступ (проверка механики)
  renderPuzzle();
  nextQuestion();
}
function startHskPuzzle(lv){
  lv = Math.max(1, Math.min(6, parseInt(lv, 10) || 1));
  var order = shuffle(Array.from({length:TOTAL}, function(_,i){ return i; }));
  P = {key:'hsk' + lv, mode:'hsk', lv:lv, used:{}, alpha:{name:'HSK ' + lv},
       opened:0, order:order, errors:0, streak:0, done:false, lastKind:null, q:null};
  window.__pzP = P;
  renderPuzzle();
  nextQuestion();
}
function renderPuzzle(){
  var scr = document.getElementById('puzzleBoard');
  if(!scr) return;
  var st = loadState();
  var html = '<div class="pz-head">' +
    '<button class="icon-btn" data-pz="exit">✕</button>' +
    '<div class="pz-title">' + esc(P.alpha.name) + '</div>' +
    '<div class="pz-awards">🎁 ' + awards(st, P.key) + '</div></div>' +
    '<div class="pz-progress"><div class="pz-progress-in" style="width:0%"></div></div>' +
    '<div class="pz-body"><div class="pz-board">';
  for(var i=0;i<TOTAL;i++){
    html += '<div class="pz-cell" data-i="' + i + '"></div>';
  }
  html += '</div><div class="pz-side">' +
    '<div class="pz-prompt"></div>' +
    '<div class="pz-what"></div>' +
    '<div class="pz-big"></div>' +
    '<div class="pz-pin"></div>' +
    '<div class="pz-opts"></div>' +
    '<div class="pz-hint" aria-live="polite"></div>' +
    '</div></div>';
  scr.innerHTML = html;
}
function paintBoard(){
  var cells = document.querySelectorAll('#puzzleBoard .pz-cell');
  var n = Math.min(P.opened, TOTAL);
  for(var i=0;i<n;i++){
    var idx = P.order[i];
    var c = cells[idx];
    if(c && !c.classList.contains('pz-on')){
      c.classList.add('pz-on');
      c.style.backgroundImage = 'url("data:image/svg+xml;utf8,' + encodeURIComponent(awardSVG(P.awardIdx||0)) + '")';
      c.style.backgroundSize = (COLS*100) + '% ' + (ROWS*100) + '%';
      var col = idx % COLS, row = Math.floor(idx / COLS);
      c.style.backgroundPosition = (col/(COLS-1)*100) + '% ' + (row/(ROWS-1)*100) + '%';
      (function(cell){ cell.classList.add('pz-pop'); setTimeout(function(){ cell.classList.remove('pz-pop'); }, 420); })(c);
    }
  }
  var bar = document.querySelector('#puzzleBoard .pz-progress-in');
  if(bar) bar.style.width = (P.opened / TOTAL * 100) + '%';
}
function nextQuestion(){
  if(!P || P.done) return;
  if(P.opened >= TOTAL){ finishPuzzle(); return; }
  P.q = (P.mode === 'hsk') ? makeHskQuestion() : makeQuestion(P.alpha, P.lastKind);
  P.lastKind = P.q.kind;
  var side = document.querySelector('#puzzleBoard .pz-side');
  if(!side) return;
  side.querySelector('.pz-prompt').textContent = P.q.prompt;
  var whatEl = side.querySelector('.pz-what');
  if(whatEl) whatEl.textContent = P.q.what || '';
  var big = side.querySelector('.pz-big');
  var pin = side.querySelector('.pz-pin');
  if(P.q.kind === 'hsk'){
    if(P.q.audio){
      big.innerHTML = '<button class="pz-speak" data-pz="speak" aria-label="прослушать">🔊</button>';
      big.className = 'pz-big pz-audio';
      (function(a){ setTimeout(function(){ A.speak(a, 'cn', 'auto'); }, 200); })(P.q.audio);
    }else{
      big.textContent = P.q.big;
      big.className = 'pz-big' + (String(P.q.big || '').length > 14 ? ' pz-sent' : '');
    }
    pin.textContent = P.q.pin || '';
  }else{
    big.innerHTML = esc(P.q.big) + (P.q.rom ? '<i class="pz-rom">' + esc(P.q.rom) + '</i>' : '') +
      (P.q.say ? '<button class="pz-snd" data-pz="say" aria-label="прослушать звук" title="Прослушать звук">🔊</button>' : '');
    big.className = 'pz-big' + (P.q.kind === 'read2' ? ' pz-glyph' : '');
    pin.textContent = '';
  }
  var long = false;
  for(var j=0; j<P.q.opts.length; j++){ if(String(P.q.opts[j]).length > 15) long = true; }
  var oh = '';
  for(var i=0;i<P.q.opts.length;i++){
    oh += '<button class="pz-opt' + (long ? ' pz-opt-long' : '') + '" data-opt="' + i + '">' + esc(P.q.opts[i]) + '</button>';
  }
  side.querySelector('.pz-opts').innerHTML = oh;
  side.querySelector('.pz-hint').textContent = '';
}
function answerPuzzle(i, btn){
  if(!P || P.done || !P.q) return;
  var val = P.q.opts[i];
  if(val === P.q.answer){
    blip(true);
    P.streak = 0;
    P.opened++;
    if(P.q.kind === 'hsk' && P.q.w){ A.speak(wChars(P.q.w), 'cn'); learnHit('cn', P.q.w, 'hskpz', true); }
    btn.classList.add('pz-ok');
    paintBoard();
    if(P.opened >= TOTAL){
      setTimeout(finishPuzzle, 400);
    }else{
      setTimeout(nextQuestion, 260);
    }
  }else{
    blip(false);
    P.errors++;
    P.streak++;
    btn.classList.add('pz-bad');
    if(P.q.item){
      markWeak(P.key + ':' + P.alpha.glyphs(P.q.item), P.alpha.glyphs(P.q.item) + ' — ' + P.q.item.ru, 'puzzle');
    }else if(P.q.kind === 'hsk' && P.q.w){
      var ww = P.q.w;
      markWeak('cn:' + ww.h, ww.h + ' ' + (ww.p || '') + ' — ' + ww.r, 'puzzle');
      learnHit('cn', ww, 'hskpz', false);
    }
    (function(b){ setTimeout(function(){ b.classList.remove('pz-bad'); }, 400); })(btn);
    var hint = document.querySelector('#puzzleBoard .pz-hint');
    if(P.streak >= 2 && hint){
      if(P.q.item){
        hint.textContent = '💡 Подсказка: образ — «' + P.q.item.a + '»';
      }else if(P.q.kind === 'hsk' && P.q.w){
        var w = P.q.w;
        hint.textContent = '💡 ' + w.h + (w.p ? ' (' + w.p + ')' : '') + ' — ' + w.r;
      }
    }
  }
}
function finishPuzzle(){
  if(!P || P.done) return;
  P.done = true;
  var st = loadState();
  st.awards = st.awards || {};
  st.awards[P.key] = (st.awards[P.key] || 0) + 1;
  st.parties = (st.parties || 0) + 1;
  saveState(st);
  gsAdd(P.key, TOTAL, P.errors || 0);
  fanfare();
  var side = document.querySelector('#puzzleBoard .pz-side');
  var n = awards(st, P.key);
  P.awardIdx = (n - 1) % 6;
  if(side){
    side.innerHTML = '<div class="pz-fin">🎉 Пазл собран!</div>' +
      '<img class="pz-fin-img" alt="награда" src="data:image/svg+xml;utf8,' + encodeURIComponent(awardSVG(P.awardIdx)) + '">' +
      '<div class="pz-fin-sub">🎁 Награда ' + n + ' сохранена</div>' +
      '<button class="btn" data-pz="again">Ещё партия</button> ' +
      '<button class="btn ghost" data-pz="menu">В меню</button>';
  }
  // открываем все клетки
  P.opened = TOTAL;
  paintBoard();
}

/* ---------------- экраны ---------------- */
function renderGamesMenu(){
  var el = document.getElementById('gamesBody');
  if(!el) return;
  var st = loadState();
  var total = 0;
  Object.keys(ALPHABETS).forEach(function(k){ total += awards(st, k); });
  var hskTotal = 0;
  for(var lv=1; lv<=6; lv++) hskTotal += awards(st, 'hsk' + lv);
  var rec = st.rec || {};
  var h = '<div class="gz-cards">' +
    '<button class="gz-card" data-gz="alphabet"><span class="gz-ico">🔤</span>' +
    '<b>Пазлы-алфавиты</b><small>японский · корейский — собери картинку</small>' +
    '<em>🎁 наград: ' + total + '</em></button>' +
    '<button class="gz-card" data-gz="hskpz"><span class="gz-ico">🧩</span>' +
    '<b>Пазлы HSK</b><small>китайский · уровни 1–6 — собери картинку</small>' +
    '<em>🎁 наград: ' + hskTotal + '</em></button>' +
    '<button class="gz-card" data-gz="jump"><span class="gz-ico">🏃</span>' +
    '<b>Прыжки</b><small>прыгай головой в верный ответ — расти в высоту</small>' +
    '<em>🏆 рекорд: ' + (rec.jump || 0) + ' м</em></button>' +
    '<button class="gz-card" data-gz="snake"><span class="gz-ico">🐍</span>' +
    '<b>Змейка</b><small>змейкой собери буквы слова среди кучи других</small>' +
    '<em>🏆 рекорд: ' + (rec.snake || 0) + ' слов</em></button>' +
    '<button class="gz-card" data-gz="match"><span class="gz-ico">🔗</span>' +
    '<b>Сопоставление</b><small>иероглиф + пиньинь ↔ перевод — соедини все 6 пар</small>' +
    '<em>🏆 лучшее: ' + (rec.match ? rec.match + ' ходов' : '—') + '</em></button>' +
    '<button class="gz-card" data-gz="dress"><span class="gz-ico">👕</span>' +
    '<b>Одень героя</b><small>выбери из 20+ слов то, что подходит: одежда, кошка, утро…</small>' +
    '<em>🎁 наград: ' + awards(st, 'dress') + '</em></button>' +
    '<button class="gz-card" data-gz="mah"><span class="gz-ico">🀄</span>' +
    '<b>Маджонг-слова</b><small>составь слова из плиток-иероглифов: 睡 + 觉 = спать</small>' +
    '<em>🏆 рекорд: ' + (rec.mah ? rec.mah + ' очков' : '—') + '</em></button>' +
    '<button class="gz-card" data-gz="holes"><span class="gz-ico">🕳️</span>' +
    '<b>Лунки тем</b><small>6 случайных тем из всего словаря · от 3 до 25 слов в каждой</small>' +
    '<em>🏆 рекорд: ' + (rec.holes ? rec.holes + ' очков' : '—') + '</em></button>' +
    '<button class="gz-card" data-gz="grid"><span class="gz-ico">🔎</span>' +
    '<b>Сетка иероглифов</b><small>найди в сетке 10×10 все иероглифы русского слова</small>' +
    '<em>🏆 рекорд: ' + (rec.grid ? rec.grid + ' очков' : '—') + ' · 🎁 наград: ' + awards(st, 'grid') + '</em></button>' +
    '</div>';
  el.innerHTML = h;
}
function renderHskPzMenu(){
  var el = document.getElementById('hskpzBody');
  if(!el) return;
  var st = loadState();
  var h = '<div class="gz-cards">';
  for(var lv=1; lv<=6; lv++){
    var n = 0;
    try{ n = A.pools(lv).cum.length; }catch(e){}
    h += '<button class="gz-card" data-hsklv="' + lv + '"><span class="gz-ico">🧩</span>' +
      '<b>HSK ' + lv + '</b>' +
      '<small>китайский · ~' + n + ' слов в пуле · задания как на экзамене</small>' +
      '<em>🎁 наград: ' + awards(st, 'hsk' + lv) + ' / 6</em></button>';
  }
  h += '</div>';
  el.innerHTML = h;
}
function renderAlphabetMenu(){
  var el = document.getElementById('alphabetBody');
  if(!el) return;
  var st = loadState();
  var h = '<div class="gz-cards">';
  Object.keys(ALPHABETS).forEach(function(k){
    var a = ALPHABETS[k];
    h += '<button class="gz-card" data-alpha="' + k + '"><span class="gz-ico">' +
      '<img src="' + a.flag + '" alt=""></span><b>' + esc(a.name) + '</b>' +
      '<small>' + esc(a.sub) + ' · ' + (a.detail || (a.items.length + ' букв')) + '</small>' +
      '<em>🎁 наград: ' + awards(st, k) + ' / 6</em></button>';
  });
  h += '</div>';
  el.innerHTML = h;
}

/* ================= ПРЫЖКИ ================= */
var activeScr = null;
var J = null, S = null, M = null, DR = null, MH = null, H = null, FG = null;

function wChars(w){ return String((w && w.h) || '').replace(/[（(][^）)]*[）)]/g, '').trim(); }
/* ---- пиньинь: делим пиньинь слова на слоги (подсказки под иероглифами) ---- */
var PY_SYL_SET = (function(){
  var s = 'a o e ai ei ao ou an en ang er ' +
    'yi ya yo ye yao you yan yin yang ying yong yu yue yuan yun ' +
    'wu wa wo wai wei wan wen wang weng ' +
    'ba bo bai bei bao ban ben bang beng bi bie biao bian bin bing bu ' +
    'pa po pai pei pao pou pan pen pang peng pi pie piao pian pin ping pu ' +
    'ma mo me mai mei mao mou man men mang meng mi mie miao miu mian min ming mu ' +
    'fa fo fei fou fan fen fang feng fu ' +
    'da de dai dei dao dou dan den dang deng dong di die diao diu dian ding du duo dui duan dun ' +
    'ta te tai tao tou tan tang teng tong ti tie tiao tian ting tu tuo tui tuan tun ' +
    'na ne nai nei nao nou nan nen nang neng nong ni nie niao niu nian nin niang ning nu nuo nuan nun nv nve ' +
    'la le lai lei lao lou lan lang leng long li lia lie liao liu lian lin liang ling lu luo luan lun lv lve ' +
    'ga ge gai gei gao gou gan gen gang geng gong gu gua guo guai gui guan gun guang ' +
    'ka ke kai kao kou kan ken kang keng kong ku kua kuo kuai kui kuan kun kuang ' +
    'ha he hai hei hao hou han hen hang heng hong hu hua huo huai hui huan hun huang ' +
    'ji jia jie jiao jiu jian jin jiang jing jiong ju jue juan jun ' +
    'qi qia qie qiao qiu qian qin qiang qing qiong qu que quan qun ' +
    'xi xia xie xiao xiu xian xin xiang xing xiong xu xue xuan xun ' +
    'zha zhe zhi zhai zhei zhao zhou zhan zhen zhang zheng zhong zhu zhua zhuo zhuai zhui zhuan zhun zhuang ' +
    'cha che chi chai chao chou chan chen chang cheng chong chu chua chuo chuai chui chuan chun chuang ' +
    'sha she shi shai shei shao shou shan shen shang sheng shu shua shuo shuai shui shuan shun shuang ' +
    're ri rao rou ran ren rang reng rong ru rua ruo rui ruan run ' +
    'za ze zi zai zei zao zou zan zen zang zeng zong zu zuo zui zuan zun ' +
    'ca ce ci cai cao cou can cen cang ceng cong cu cuo cui cuan cun ' +
    'sa se si sai sao sou san sen sang seng song su suo sui suan sun ' +
    'm n ng hm hng ê';
  var m = {};
  s.split(' ').forEach(function(x){ if(x) m[x] = 1; });
  return m;
})();
function pyNorm(s){
  return String(s || '').toLowerCase().replace(/[üǖǘǚǜ]/g, 'v')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}
function pyTones(s){
  var m = String(s || '').replace(/[üǖǘǚǜ]/g, 'v').normalize('NFD').match(/[\u0300-\u036f]/g);
  return m ? m.length : 0;
}
var PY_FIX = {'西南':['xī','nán'], '原来':['yuán','lái']};
/* пиньинь 2-сложного слова → [слог1, слог2]; null, если разделить не вышло */
function pinSplit(p, h){
  p = String(p || '').trim();
  h = String(h || '').trim();
  if(!p) return null;
  if(PY_FIX[h]) return PY_FIX[h].slice();
  // эрхуа: 这儿 zhèr, 哪儿 nǎr — «р» относится к первому слогу, у 儿 своего слога нет
  if(h.length === 2 && h.charAt(1) === '儿' && !/[\s'’]/.test(p) && /r$/i.test(p) && pyTones(p) === 1){
    return [p, ''];
  }
  if(/['’]/.test(p)){
    var ap = p.replace(/’/g, "'").split("'").map(function(x){ return x.trim(); }).filter(Boolean);
    if(ap.length === 2 && PY_SYL_SET[pyNorm(ap[0])] && PY_SYL_SET[pyNorm(ap[1])]) return ap;
  }
  var parts = p.split(/\s+/).filter(Boolean);
  if(parts.length === 2) return parts;
  var sp = p.replace(/[\s'’·]/g, '');
  if(!sp) return null;
  var tn = pyTones(sp), best = null, bestScore = -1e9, tie = false;
  for(var i = 1; i < sp.length; i++){
    var a = sp.slice(0, i), b = sp.slice(i);
    if(!PY_SYL_SET[pyNorm(a)] || !PY_SYL_SET[pyNorm(b)]) continue;
    var ta = pyTones(a), tb = pyTones(b), sc = 0;
    if(tn === 2){ sc += (ta === 1 && tb === 1) ? 20 : -10; }
    else if(tn === 1){ if(ta === 1) sc += 8; if(tb === 1) sc += 2; }
    else { sc += 2; }
    if(sc > bestScore){ bestScore = sc; best = [a, b]; tie = false; }
    else if(sc === bestScore){ tie = true; }
  }
  if(!best || tie) return null;
  return best;
}
/* карта «иероглиф → слог пиньиня» по словам раунда; неоднозначные чтения пропускаем */
function pinMapFor(words){
  var map = {}, amb = {};
  for(var i = 0; i < words.length; i++){
    var w = words[i], s = wChars(w);
    if(!s || s.length !== 2) continue;
    var syl = pinSplit(w.p, s);
    if(!syl || !syl[0] || !syl[1]) continue;
    for(var k = 0; k < 2; k++){
      var ch = s.charAt(k), py = syl[k];
      if(amb[ch]) continue;
      if(map[ch] && map[ch] !== py){ amb[ch] = 1; delete map[ch]; }
      else map[ch] = py;
    }
  }
  return map;
}
var cnPinCache = {};
function cnPinyin(txt){
  txt = String(txt || '').trim();
  if(!/[\u4e00-\u9fff]/.test(txt)) return '';
  if(cnPinCache.hasOwnProperty(txt)) return cnPinCache[txt];
  var p = [], out = '';
  try{ p = A.pools(6).cum; }catch(e){}
  for(var i = 0; i < p.length; i++){
    if(p[i].h === txt || wChars(p[i]) === txt){ out = p[i].p || ''; break; }
  }
  cnPinCache[txt] = out;
  return out;
}
/* перевод китайского слова (для плиток «Прыжков»); для не-китайских вариантов — пусто */
var cnRuCache = {};
function cnRu(txt){
  txt = String(txt || '').trim();
  if(!/[\u4e00-\u9fff]/.test(txt)) return '';
  if(cnRuCache.hasOwnProperty(txt)) return cnRuCache[txt];
  var p = [], out = '';
  try{ p = A.pools(6).cum; }catch(e){}
  for(var i = 0; i < p.length; i++){
    if(p[i].h === txt || wChars(p[i]) === txt){ out = String(p[i].r || '').trim(); break; }
  }
  return (cnRuCache[txt] = out);
}
function shortTr(txt){
  return String(txt || '').split(/[;\/,（(]/)[0].replace(/\s+/g, ' ').trim();
}
function livesTxt(n, max){
  n = Math.max(0, n);
  return new Array(n + 1).join('♥') + new Array(Math.max(0, max - n) + 1).join('♡');
}
function roundRect(ctx, x, y, w, h, r){
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function jzWrap(ctx, text, x, y, maxW, lh, maxLines){
  var words = String(text).split(/\s+/), line = '', lines = [], i;
  for(i = 0; i < words.length; i++){
    var t = line ? line + ' ' + words[i] : words[i];
    if(ctx.measureText(t).width > maxW && line){ lines.push(line); line = words[i]; }
    else line = t;
    if(lines.length >= maxLines) break;
  }
  if(line && lines.length < maxLines) lines.push(line);
  for(i = 0; i < lines.length; i++) ctx.fillText(lines[i], x, y + i * lh);
  return lines.length;
}
/* перенос текста по словам (длинные слова без пробелов режем по буквам) */
function jzLines(ctx, text, maxW, maxLines){
  var words = String(text).split(/\s+/).filter(Boolean), lines = [], cur = '', i, j;
  function chars(w, first){
    var part = first ? '' : w, out = [], k;
    for(k = 0; k < w.length; k++){
      var np = part + w.charAt(k);
      if(ctx.measureText(np).width > maxW && part){ out.push(part); part = w.charAt(k); }
      else part = np;
    }
    return {out: out, rest: part};
  }
  for(i = 0; i < words.length; i++){
    var w = words[i], t = cur ? cur + ' ' + w : w;
    if(ctx.measureText(t).width <= maxW){ cur = t; continue; }
    if(cur){ lines.push(cur); cur = ''; }
    if(ctx.measureText(w).width <= maxW){ cur = w; continue; }
    var r = chars(w, true);
    for(j = 0; j < r.out.length; j++) lines.push(r.out[j]);
    cur = r.rest;
    if(lines.length >= maxLines) break;
  }
  if(cur && lines.length < maxLines) lines.push(cur);
  return lines.slice(0, maxLines);
}
function saveRec(key, val, better){
  var st = loadState();
  st.rec = st.rec || {};
  var old = st.rec[key] || 0, best = old;
  if(better === 'min'){ if(!old || val < old) best = val; }
  else if(val > old) best = val;
  st.rec[key] = best;
  st.parties = (st.parties || 0) + 1;
  saveState(st);
  return {best: best, isRec: (best !== old)};
}
function addAward(key, n){
  var st = loadState();
  st.awards = st.awards || {};
  st.awards[key] = (st.awards[key] || 0) + (n || 1);
  saveState(st);
}

function saveJzOpts(){
  if(!J) return;
  var st = loadState();
  st.jz = {pin: J.showPin !== false, tr: !!J.showTr};
  saveState(st);
}
function startJump(){
  stopJump();
  var body = document.getElementById('jumpBody');
  if(!body) return;
  var st0 = loadState(), jo = st0.jz || {}, showPin = jo.pin !== false, showTr = jo.tr === true;
  body.innerHTML =
    '<div class="mg-head"><button class="icon-btn" data-go="scr-games">←</button>' +
    '<div class="mg-title">🏃 Прыжки</div>' +
    '<div class="mg-stat"><span id="jzLives">♥♥♥</span> · <b id="jzH">0 м</b></div></div>' +
    '<div class="mg-note">W / ↑ / пробел — прыжок · A D / ← → — влево-вправо (на телефоне — кнопки ниже). ' +
    'Прыгай головой в блок с верным ответом: зелёный = растёшь в высоту, красный = ошибка.</div>' +
    '<div class="jz-opts">' +
      '<label class="jz-chk"><input type="checkbox" id="jzShowPin"' + (showPin ? ' checked' : '') + '><span>Показывать пиньинь</span></label>' +
      '<label class="jz-chk"><input type="checkbox" id="jzShowTr"' + (showTr ? ' checked' : '') + '><span>Показывать перевод</span></label>' +
    '</div>' +
    '<div class="jz-wrap"><canvas id="jzCv" width="600" height="440"></canvas></div>' +
    '<div class="jz-pad"><button class="mg-pad-btn" data-jz-key="l" aria-label="влево">◀</button>' +
    '<button class="mg-pad-btn mg-pad-jump" data-jz-key="u" aria-label="прыжок">▲ прыжок</button>' +
    '<button class="mg-pad-btn" data-jz-key="r" aria-label="вправо">▶</button></div>' +
    '<div class="mg-fin" id="jzFin" style="display:none"></div>';
  var cv = document.getElementById('jzCv');
  J = {cv:cv, ctx:cv.getContext('2d'), W:600, H:440, px:283, py:388, vy:0,
       onGround:true, lives:3, height:0, correct:0, wrong:0, aw:0, rowY:192,
       blocks:[], q:null, lastKind:null, pending:false, pendingAt:0, revealDelay:0, hitLock:false,
       showPin:showPin, showTr:showTr, reveal:null,
       toast:'', toastT:0, toastMs:1000, toastOk:true, over:false, raf:0, keys:{l:false, r:false}};
  var cp = document.getElementById('jzShowPin'), ct = document.getElementById('jzShowTr');
  if(cp) cp.addEventListener('change', function(){ if(J){ J.showPin = cp.checked; saveJzOpts(); cp.blur(); } });
  if(ct) ct.addEventListener('change', function(){ if(J){ J.showTr = ct.checked; saveJzOpts(); ct.blur(); } });
  jzQuestion();
  J.raf = requestAnimationFrame(jzFrame);
}
function stopJump(){
  if(!J) return;
  J.over = true;
  if(J.raf) cancelAnimationFrame(J.raf);
  J = null;
}
function jzQuestion(){
  var q;
  if(Math.random() < 0.5){
    var keys = ['hira', 'kata', 'hang'];
    q = makeQuestion(ALPHABETS[keys[Math.floor(Math.random() * 3)]], J.lastKind);
  }else{
    q = makeHskQuestion(1 + Math.floor(Math.random() * 3), {});
  }
  J.lastKind = (q.kind === 'read2' || q.kind === 'find') ? q.kind : null;
  J.q = q;
  J.reveal = null; J.revealDelay = 0; J.pendingAt = 0;
  var n = Math.min(q.opts.length, 8), gap = 8, x0 = 20;
  var bw = (J.W - 40 - gap * (n - 1)) / n;
  J.blocks = [];
  for(var i = 0; i < n; i++){
    var txt = String(q.opts[i]), hz = /[\u4e00-\u9fff]/.test(txt);
    J.blocks.push({x:x0 + i * (bw + gap), w:bw, h:86,
                   t:txt, hz:hz, pin:hz ? cnPinyin(txt) : '', tr:hz ? shortTr(cnRu(txt)) : '',
                   ok:(q.opts[i] === q.answer), state:0});
  }
  if(q.audio){
    (function(a){ setTimeout(function(){ if(J && J.q === q) A.speak(a, 'cn', 'auto'); }, 250); })(q.audio);
  }
}
function jzHit(b){
  if(!J || J.over || J.dying) return;
  J.hitLock = true;
  if(b.ok){
    b.state = 1; blip(true);
    J.correct++; J.height += 10;
    if(J.q && J.q.w){ A.speak(wChars(J.q.w), 'cn'); learnHit('cn', J.q.w, 'jump', true); }
    J.vy = -8;
    J.toast = '+10 м!'; J.toastOk = true; J.toastT = Date.now(); J.toastMs = 1000;
    J.revealDelay = 0; J.pendingAt = 0;
    if(J.correct % 4 === 0){
      addAward('jump', 1); J.aw++; fanfare();
      J.toast = '🎁 +1 награда!'; J.toastT = Date.now();
    }
    updJzHud();
  }else{
    b.state = 2; blip(false);
    J.lives--; J.wrong = (J.wrong || 0) + 1; J.vy = -6;
    if(J.q){
      if(J.q.w){ markWeak('cn:' + J.q.w.h, J.q.w.h + ' ' + (J.q.w.p || '') + ' — ' + J.q.w.r, 'jump'); learnHit('cn', J.q.w, 'jump', false); }
      else markWeak('q:' + J.q.answer, J.q.answer, 'jump');
    }
    // показываем, какой вариант был правильным: подсвечиваем плитку и держим вопрос ~1.7 с
    var cb = null;
    for(var bi = 0; bi < J.blocks.length; bi++){ if(J.blocks[bi].ok){ cb = J.blocks[bi]; break; } }
    if(cb){
      cb.reveal = true; J.reveal = cb;
      J.toast = '✗ Неверно! Правильно: ' + cb.t + (cb.pin ? ' (' + cb.pin + ')' : '') + (cb.tr ? ' — ' + shortTr(cb.tr) : '');
    }else{
      J.toast = '✗ Неверно! Правильно: ' + (J.q && J.q.answer != null ? J.q.answer : '');
    }
    J.toastOk = false; J.toastT = Date.now(); J.toastMs = 1800;
    J.pendingAt = Date.now(); J.revealDelay = 1700;
    updJzHud();
    if(J.lives <= 0){ J.pending = true; J.dying = true; return; }
  }
  J.pending = true;
}
function updJzHud(){
  var l = document.getElementById('jzLives'), h = document.getElementById('jzH');
  if(l) l.textContent = livesTxt(J.lives, 3);
  if(h) h.textContent = J.height + ' м';
}
function jzOver(){
  if(!J || J.over) return;
  J.over = true;
  if(J.raf) cancelAnimationFrame(J.raf);
  var rec = saveRec('jump', J.height, 'max');
  var g = gsAdd('jump', J.correct, J.wrong || 0, {best: rec.best});
  var st = loadState(), weak = weakTop(st, 3);
  var weakTxt = weak.length ? '<div class="mg-weak">🧠 Слабые места: ' + weak.map(function(x){ return esc(x.label) + ' ×' + x.n; }).join(' · ') + '</div>' : '';
  var fin = document.getElementById('jzFin');
  if(fin){
    fin.style.display = 'block';
    fin.innerHTML = '<h3>🏁 Игра окончена</h3>' +
      '<p>Высота: <b>' + J.height + ' м</b> · верных ответов: <b>' + J.correct + '</b> · точность: <b>' + accPct(g) + '%</b><br>' +
      'Рекорд: <b>' + rec.best + ' м</b>' + (rec.isRec ? ' 🏆 новый!' : '') +
      (J.aw ? '<br>🎁 наград собрано: +' + J.aw : '') + '</p>' + weakTxt +
      '<div class="row2"><button class="btn know" data-jz="again">Ещё раз</button>' +
      '<button class="btn" data-go="scr-games">В меню</button></div>';
  }
  fanfare();
}
function jzFrame(){
  if(!J || J.over) return;
  if(!J.dying){
    if(J.keys.l) J.px -= 4.2;
    if(J.keys.r) J.px += 4.2;
    if(J.px < 0) J.px = 0;
    if(J.px > J.W - 34) J.px = J.W - 34;
  }
  J.vy += 0.5;
  J.py += J.vy;
  var groundY = J.H - 18 - 34;
  if(J.py >= groundY){ J.py = groundY; J.vy = 0; J.onGround = true; }
  else J.onGround = false;
  if(J.pending && J.onGround && Date.now() >= (J.pendingAt || 0) + (J.revealDelay || 0)){
    if(J.dying){ jzOver(); return; }
    J.pending = false; J.hitLock = false; jzQuestion();
  }
  if(J.vy < 0 && !J.hitLock && J.blocks.length){
    var prev = J.py - J.vy, i, b;
    for(i = 0; i < J.blocks.length; i++){
      b = J.blocks[i];
      if(b.state) continue;
      if(J.px + 34 > b.x && J.px < b.x + b.w &&
         J.py <= J.rowY + b.h && prev >= J.rowY + b.h){
        jzHit(b); break;
      }
    }
  }
  if(!J || J.over) return;
  jzDraw();
  if(!J.over) J.raf = requestAnimationFrame(jzFrame);
}
function jzDraw(){
  var ctx = J.ctx, W = J.W, H = J.H, i;
  var g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#E3F2FD'); g.addColorStop(1, '#FFF8E1');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#A5D6A7'; ctx.fillRect(0, H - 18, W, 18);
  ctx.fillStyle = '#66BB6A'; ctx.fillRect(0, H - 18, W, 5);
  ctx.textAlign = 'center';
  if(J.q){
    ctx.fillStyle = '#111';
    ctx.font = 'bold 25px Arial, sans-serif';
    ctx.fillText(J.q.prompt, W / 2, 30);
    if(J.q.what){
      ctx.fillStyle = '#9AA0A6';
      ctx.font = '900 15px Arial, sans-serif';
      ctx.fillText(String(J.q.what).toUpperCase(), W / 2, 52);
    }
    var pinY = 162;
    if(J.q.audio){
      ctx.fillStyle = '#7C4DFF';
      ctx.font = '900 54px Arial, sans-serif';
      ctx.fillText('🔊', W / 2, 124);
    }else if(J.q.big != null && J.q.big !== ''){
      var bigTxt = String(J.q.big) + (J.q.rom ? ' (' + J.q.rom + ')' : '');
      var fs = bigTxt.length > 16 ? 26 : (bigTxt.length > 8 ? 38 : 54);
      ctx.fillStyle = '#111';
      ctx.font = '900 ' + fs + 'px "Microsoft YaHei","Malgun Gothic",Arial,sans-serif';
      if(bigTxt.length > 16){
        ctx.textAlign = 'left';
        var nl = jzWrap(ctx, bigTxt, 26, 88, W - 52, fs + 7, 3);
        ctx.textAlign = 'center';
        pinY = Math.min(182, 88 + (nl - 1) * (fs + 7) + 32);
      }else{
        ctx.fillText(bigTxt, W / 2, 120);
      }
    }
    if(J.q.pin && J.showPin !== false){
      ctx.fillStyle = '#7C4DFF';
      ctx.font = '800 26px Arial, sans-serif';
      ctx.fillText(J.q.pin, W / 2, pinY);
    }
  }
  for(i = 0; i < J.blocks.length; i++){
    var b = J.blocks[i], y = J.rowY, cx = b.x + b.w / 2;
    ctx.fillStyle = b.state === 1 ? '#00E676' : (b.state === 2 ? '#FF5252' : (b.reveal ? '#C8E6C9' : '#fff'));
    ctx.strokeStyle = (b.reveal || b.state === 1) ? '#1B5E20' : '#111'; ctx.lineWidth = b.reveal ? 4 : 3;
    roundRect(ctx, b.x, y, b.w, b.h, 10);
    ctx.fill(); ctx.stroke();
    if(b.reveal){
      ctx.fillStyle = '#1B5E20';
      ctx.font = '900 15px Arial, sans-serif';
      ctx.fillText('✓', b.x + b.w - 12, y + 15);
    }
    if(b.hz){
      // иероглифы + (по галочке) пиньинь + (по галочке) перевод; длинный текст уменьшаем под плитку
      var showPin = (J.showPin !== false) && !!b.pin;
      var trLines = [], tfs = 12.5, tlh = 14;
      if(J.showTr && b.tr){
        ctx.font = '700 ' + tfs + 'px Arial, sans-serif';
        trLines = jzLines(ctx, b.tr, b.w - 8, 2);
        if(trLines.length > 1){
          tfs = 11; tlh = 13;
          ctx.font = '700 ' + tfs + 'px Arial, sans-serif';
          trLines = jzLines(ctx, b.tr, b.w - 8, 2);
        }
      }
      var hfs = b.t.length <= 2 ? 38 : (b.t.length <= 4 ? 28 : 22);
      if(showPin && trLines.length) hfs = Math.min(hfs, 31);
      else if(trLines.length) hfs = Math.min(hfs, 34);
      ctx.fillStyle = '#111';
      ctx.font = '900 ' + hfs + 'px "Microsoft YaHei","Malgun Gothic",Arial,sans-serif';
      while(hfs > 11 && ctx.measureText(b.t).width > b.w - 8){
        hfs--; ctx.font = '900 ' + hfs + 'px "Microsoft YaHei","Malgun Gothic",Arial,sans-serif';
      }
      var hzY, pinY2 = 0, trY = 0;
      if(showPin && trLines.length){ hzY = y + 30; pinY2 = y + 48; trY = y + 62; }
      else if(showPin){ hzY = y + 43 - Math.max(0, (38 - hfs) * 0.25); pinY2 = y + 73; }
      else if(trLines.length){ hzY = y + 35; trY = y + 54; }
      else { hzY = y + 55; }
      ctx.fillStyle = '#111';
      ctx.font = '900 ' + hfs + 'px "Microsoft YaHei","Malgun Gothic",Arial,sans-serif';
      ctx.fillText(b.t, cx, hzY);
      if(showPin){
        var pfs = trLines.length ? 16 : 22;
        ctx.fillStyle = '#7C4DFF';
        ctx.font = '800 ' + pfs + 'px Arial, sans-serif';
        while(pfs > 10 && ctx.measureText(b.pin).width > b.w - 8){
          pfs--; ctx.font = '800 ' + pfs + 'px Arial, sans-serif';
        }
        ctx.fillText(b.pin, cx, pinY2);
      }
      if(trLines.length){
        for(var ti = 0; ti < trLines.length; ti++){
          var line = trLines[ti], tf = tfs;
          ctx.font = '700 ' + tf + 'px Arial, sans-serif';
          while(tf > 9 && ctx.measureText(line).width > b.w - 8){
            tf--; ctx.font = '700 ' + tf + 'px Arial, sans-serif';
          }
          ctx.fillStyle = '#333';
          ctx.fillText(line, cx, trY + ti * tlh);
        }
      }
    }else{
      var maxW = b.w - 12;
      var bfs = b.t.length > 16 ? 18 : 25;
      var words = b.t.split(/\s+/).filter(Boolean);
      // подбираем кегль так, чтобы обычные слова (до 11 букв) не рвались посреди слова
      for(;;){
        ctx.font = '800 ' + bfs + 'px Arial, sans-serif';
        var longW = 0;
        for(var wi = 0; wi < words.length; wi++){
          if(words[wi].length > 11) continue;
          var wd = ctx.measureText(words[wi]).width;
          if(wd > longW) longW = wd;
        }
        if(longW <= maxW || bfs <= 13) break;
        bfs -= 1;
      }
      var blh = bfs + (bfs > 21 ? 4 : 3), lines, maxL;
      for(;;){
        blh = bfs + (bfs > 21 ? 4 : 3);
        maxL = Math.min(5, Math.max(1, Math.floor((b.h - 8 - bfs * 1.05) / blh) + 1));
        ctx.font = '800 ' + bfs + 'px Arial, sans-serif';
        lines = jzLines(ctx, b.t, maxW, 99);
        if(lines.length <= maxL && (lines.length <= 2 || bfs <= 21)) break;
        if(bfs <= 11) break;
        bfs -= 1;
      }
      blh = bfs + (bfs > 21 ? 4 : 3);
      maxL = Math.min(5, Math.max(1, Math.floor((b.h - 8 - bfs * 1.05) / blh) + 1));
      lines = lines.slice(0, maxL);
      ctx.fillStyle = '#111';
      ctx.font = '800 ' + bfs + 'px Arial, sans-serif';
      var sy = y + b.h / 2 - (lines.length - 1) * blh / 2 + bfs * 0.36;
      for(var li = 0; li < lines.length; li++) ctx.fillText(lines[li], cx, sy + li * blh);
    }
  }
  var px = J.px, py = J.py;
  ctx.fillStyle = '#FFCA28'; ctx.strokeStyle = '#111'; ctx.lineWidth = 3;
  roundRect(ctx, px, py, 34, 34, 10); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#111';
  ctx.beginPath(); ctx.arc(px + 11, py + 14, 3.2, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(px + 23, py + 14, 3.2, 0, 7); ctx.fill();
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(px + 17, py + 20, 7, 0.2, Math.PI - 0.2); ctx.stroke();
  if(J.toast && Date.now() - J.toastT < (J.toastMs || 1000)){
    var tofs = 22, toTxt = String(J.toast);
    ctx.font = '900 ' + tofs + 'px Arial, sans-serif';
    while(tofs > 12 && ctx.measureText(toTxt).width > W - 16){
      tofs--; ctx.font = '900 ' + tofs + 'px Arial, sans-serif';
    }
    ctx.fillStyle = J.toastOk ? '#00A35A' : '#C40000';
    ctx.fillText(toTxt, W / 2, J.rowY - 10);
  }
  ctx.textAlign = 'left';
}

/* ================= ЗМЕЙКА ================= */
function startSnake(){
  stopSnake();
  var body = document.getElementById('snakeBody');
  if(!body) return;
  body.innerHTML =
    '<div class="mg-head"><button class="icon-btn" data-go="scr-games">←</button>' +
    '<div class="mg-title">🐍 Змейка</div>' +
    '<div class="mg-stat"><span id="snLives">♥♥♥</span> · <b id="snScore">0</b> слов</div></div>' +
    '<div class="mg-note">Нажимай <b>W A S D</b> / стрелки или кнопки ниже — змейка делает <b>один шаг за нажатие</b>. ' +
    'Веди её по буквам слова по порядку; ошибка или стена стоят жизнь. ' +
    'Нужно развернуться? Нажми <b>противоположное направление</b> или кнопку <b>↩ Развернуться</b> — змейка поедет назад.</div>' +
    '<div class="mg-note" id="snPrompt"></div>' +
    '<div class="sn-grid" id="snGrid"></div>' +
    '<div class="sn-toast" id="snToast"></div>' +
    '<div class="sn-pad"><button class="mg-pad-btn" data-sn-dir="u" aria-label="вверх">▲</button>' +
    '<div class="sn-pad-row"><button class="mg-pad-btn" data-sn-dir="l" aria-label="влево">◀</button>' +
    '<button class="mg-pad-btn" data-sn-dir="d" aria-label="вниз">▼</button>' +
    '<button class="mg-pad-btn" data-sn-dir="r" aria-label="вправо">▶</button></div>' +
    '<button class="mg-pad-btn sn-rev" data-sn-dir="rev" aria-label="развернуться">↩ Развернуться</button></div>' +
    '<div class="mg-fin" id="snFin" style="display:none"></div>';
  S = {snake:[{r:3, c:3}, {r:3, c:2}], dir:{r:0, c:1},
       chars:[], wordChars:[], word:null, idx:0, lives:3, score:0, got:0, wrong:0, aw:0,
       cd:0, over:false};
  snNextWord();
  snPaint();
}
function snSpawn(){
  var r, c, i, best, cand, dist, d;
  for(i = 0; i < 14; i++){
    cand = []; best = null;
    for(r = 0; r < 7; r++){
      for(c = 1; c < 6; c++){
        if(S.chars[r][c - 1] === '' && S.chars[r][c] === '' && S.chars[r][c + 1] === ''){
          if(!best) best = {r:r, c:c};
          if(r >= 1 && r <= 5 && c >= 2 && c <= 4) cand.push({r:r, c:c});
        }
      }
    }
    if(cand.length) best = rnd(cand);
    if(best){
      S.snake = [{r:best.r, c:best.c}, {r:best.r, c:best.c - 1}];
      S.dir = {r:0, c:1};
      return true;
    }
    // места нет — убираем одну букву-обманку рядом с пустой клеткой (буквы слова не трогаем)
    dist = [];
    for(r = 0; r < 7; r++){
      for(c = 0; c < 6; c++){
        if(S.chars[r][c] && S.wordChars.indexOf(S.chars[r][c]) < 0 && S.chars[r][c + 1] === '') dist.push({r:r, c:c});
      }
    }
    if(!dist.length) break;
    d = rnd(dist);
    S.chars[d.r][d.c] = '';
  }
  S.snake = [{r:3, c:3}, {r:3, c:2}];
  S.dir = {r:0, c:1};
  return false;
}
function stopSnake(){
  if(!S) return;
  S.over = true;
  S = null;
}
function snPool(){
  if(!snPool.cache){
    snPool.cache = A.pools(2).cum.filter(function(w){
      var s = wChars(w); return s.length >= 2 && s.length <= 4 && w.r;
    });
  }
  return snPool.cache;
}
function snNextWord(){
  var pool = snPool();
  if(!pool.length){ snOver(); return; }
  var act = learnActiveWords('cn', pool);
  var w = act.length ? rnd(act) : rnd(pool);
  S.word = w;
  S.wordChars = wChars(w).split('');
  S.idx = 0;
  S.snake = [{r:3, c:3}, {r:3, c:2}];
  S.dir = {r:0, c:1};
  var cells = [], i, all = [];
  for(i = 0; i < 49; i++){ cells.push(''); all.push(i); }
  var wordSet = {};
  for(i = 0; i < S.wordChars.length; i++) wordSet[S.wordChars[i]] = 1;
  // безопасная зона вокруг старта: (3,1)…(3,6) = 22…27, (2,3) = 17, (4,3) = 31 — там букв нет,
  // чтобы змейка не врезалась в букву сразу после появления
  var safe = {17:1, 22:1, 23:1, 24:1, 25:1, 26:1, 27:1, 31:1};
  var order = shuffle(all).filter(function(ix){ return !safe[ix]; });
  var wordSet = {}, nDist = Math.min(14, order.length - S.wordChars.length), tries, r, t;
  for(var wi = 0; wi < S.wordChars.length; wi++) wordSet[S.wordChars[wi]] = 1;
  for(tries = 0; tries < 40; tries++){
    cells = [];
    for(i = 0; i < 49; i++) cells.push('');
    for(i = 0; i < S.wordChars.length; i++) cells[order[i]] = S.wordChars[i];
    // добавляем 12–14 букв-обманок, остальные клетки оставляем пустыми
    for(i = S.wordChars.length; i < S.wordChars.length + nDist; i++){
      var ch = '';
      for(t = 0; t < 12; t++){
        var s2 = wChars(rnd(pool));
        var c2 = s2[Math.floor(Math.random() * s2.length)];
        if(c2 && !wordSet[c2]){ ch = c2; break; }
      }
      cells[order[i]] = ch || '';
    }
    S.chars = [];
    for(r = 0; r < 7; r++) S.chars.push(cells.slice(r * 7, r * 7 + 7));
    if(snLayoutOK()) break;
  }
  if(tries >= 40){
    // не получилось спрятать буквы так, чтобы к ним был путь — оставляем только буквы слова
    for(r = 0; r < 7; r++) for(var c = 0; c < 7; c++){
      var cc = S.chars[r][c];
      if(cc && S.wordChars.indexOf(cc) < 0) S.chars[r][c] = '';
    }
  }
  // шаг — только по нажатию (W/A/S/D, стрелки, D-pad): авто-движения нет
  snSpawn();
  snHud();
}
/* проверка: к каждой букве слова можно подойти по пустым клеткам (иначе слово не собрать) */
function snLayoutOK(){
  var seen = {}, q = [[3, 3]], dr = [-1, 1, 0, 0], dc = [0, 0, -1, 1], r, c, d;
  seen[3 * 7 + 3] = 1;
  while(q.length){
    var cur = q.shift();
    for(d = 0; d < 4; d++){
      var nr = cur[0] + dr[d], nc = cur[1] + dc[d];
      if(nr < 0 || nr > 6 || nc < 0 || nc > 6) continue;
      if(seen[nr * 7 + nc] || S.chars[nr][nc] !== '') continue;
      seen[nr * 7 + nc] = 1;
      q.push([nr, nc]);
    }
  }
  for(r = 0; r < 7; r++) for(c = 0; c < 7; c++){
    if(S.chars[r][c] && S.wordChars.indexOf(S.chars[r][c]) >= 0){
      var ok = false;
      for(d = 0; d < 4; d++){
        var r2 = r + dr[d], c2 = c + dc[d];
        if(r2 >= 0 && r2 < 7 && c2 >= 0 && c2 < 7 && seen[r2 * 7 + c2]){ ok = true; break; }
      }
      if(!ok) return false;
    }
  }
  return true;
}
function snHud(){
  var p = document.getElementById('snPrompt');
  if(p && S && S.word){
    p.innerHTML = 'Собери иероглифы: <b>' + esc(S.word.r) + '</b>' +
      (S.word.p ? ' · ' + esc(S.word.p) : '') +
      ' — ждём <b class="sn-next">' + esc(S.wordChars[S.idx] || '') + '</b>' +
      ' (' + Math.min(S.idx + 1, S.wordChars.length) + '/' + S.wordChars.length + ')';
  }
  var l = document.getElementById('snLives');
  if(l && S) l.textContent = livesTxt(S.lives, 3);
  var sc = document.getElementById('snScore');
  if(sc && S) sc.textContent = S.score;
}
function snPaint(){
  var el = document.getElementById('snGrid');
  if(!el || !S) return;
  var h = '', r, c, i;
  for(r = 0; r < 7; r++){
    for(c = 0; c < 7; c++){
      var cls = 'sn-cell', on = false;
      for(i = 0; i < S.snake.length; i++){
        if(S.snake[i].r === r && S.snake[i].c === c){
          cls += (i === 0 ? ' sn-head' : ' sn-bod'); on = true; break;
        }
      }
      h += '<div class="' + cls + '">' + (on ? '' : esc(S.chars[r][c] || '')) + '</div>';
    }
  }
  el.innerHTML = h;
}
function snToast(msg){
  var el = document.getElementById('snToast');
  if(!el) return;
  el.textContent = msg;
  clearTimeout(snToast.t);
  snToast.t = setTimeout(function(){ if(el) el.textContent = ''; }, 1200);
}
function snLose(msg, isWrong){
  if(!S || S.over) return;
  S.lives--;
  if(isWrong){
    S.wrong = (S.wrong || 0) + 1;
    if(S.word){
      markWeak('cn:' + S.word.h, S.word.h + ' ' + (S.word.p || '') + ' — ' + S.word.r, 'snake');
      learnHit('cn', S.word, 'snake', false);
    }
  }
  blip(false);
  snToast(msg + ' −1 жизнь');
  if(S.lives <= 0){ snOver(); return; }
  snSpawn();
  S.cd = Date.now() + 900;         // короткая пауза, чтобы не терять жизни серией случайных нажатий
  snHud(); snPaint();
}
/* разворот: хвост становится головой, направление меняется на противоположное */
function snReverse(){
  if(!S || S.over) return;
  S.snake.reverse();
  S.dir = {r:-S.dir.r, c:-S.dir.c};
  blip(true);
  snToast('↩ Змейка развернулась — теперь можно ехать назад');
  snPaint();
}
/* один шаг змейки по нажатию клавиши/D-pad; назад (в шею) нельзя, но можно развернуться */
function snMove(k){
  if(!S || S.over) return;
  if(k === 'rev'){ snReverse(); return; }
  var d = (k === 'u') ? {r:-1, c:0} : (k === 'd') ? {r:1, c:0} : (k === 'l') ? {r:0, c:-1} : (k === 'r') ? {r:0, c:1} : null;
  if(!d) return;
  if(d.r === -S.dir.r && d.c === -S.dir.c){ snReverse(); return; }
  S.dir = d;
  snStep();
}
function snStep(){
  if(!S || S.over) return;
  var head = S.snake[0];
  var nr = head.r + S.dir.r, nc = head.c + S.dir.c;
  if(nr < 0 || nr > 6 || nc < 0 || nc > 6){ snLose('Стена!'); return; }
  var ch = S.chars[nr][nc];
  var expected = S.wordChars[S.idx];
  if(ch && ch === expected){
    S.snake.unshift({r:nr, c:nc});
    S.chars[nr][nc] = '';
    S.idx++;
    S.got = (S.got || 0) + 1;
    blip(true);
    if(S.idx >= S.wordChars.length){
      S.score++;
      if(S.score % 3 === 0){ addAward('snake', 1); S.aw++; }
      snToast('🎉 Собрано: ' + S.word.r);
      A.speak(wChars(S.word), 'cn', 'auto');
      learnHit('cn', S.word, 'snake', true);
      snNextWord();
      snPaint();
      return;
    }
  }else{
    S.snake.unshift({r:nr, c:nc});
    if(S.snake.length > 2) S.snake.pop();
    if(ch && Date.now() > S.cd){
      S.cd = Date.now() + 900;
      snLose('«' + ch + '» — не та буква!', true);
      return;
    }
  }
  snHud();
  snPaint();
}
function snOver(){
  if(!S || S.over) return;
  S.over = true;
  var rec = saveRec('snake', S.score, 'max');
  var g = gsAdd('snake', S.got || 0, S.wrong || 0, {best: rec.best});
  var st = loadState(), weak = weakTop(st, 3);
  var weakTxt = weak.length ? '<div class="mg-weak">🧠 Слабые места: ' + weak.map(function(x){ return esc(x.label) + ' ×' + x.n; }).join(' · ') + '</div>' : '';
  var fin = document.getElementById('snFin');
  if(fin){
    fin.style.display = 'block';
    fin.innerHTML = '<h3>🏁 Змейка остановилась</h3>' +
      '<p>Собрано слов: <b>' + S.score + '</b> · букв: <b>' + (S.got || 0) + '</b> · точность: <b>' + accPct(g) + '%</b><br>' +
      'Рекорд: <b>' + rec.best + '</b>' + (rec.isRec ? ' 🏆 новый!' : '') +
      (S.aw ? '<br>🎁 наград: +' + S.aw : '') + '</p>' + weakTxt +
      '<div class="row2"><button class="btn know" data-sn="again">Ещё раз</button>' +
      '<button class="btn" data-go="scr-games">В меню</button></div>';
  }
  fanfare();
}

/* ================= СОПОСТАВЛЕНИЕ ================= */
function startMatch(){
  stopMatch();
  var body = document.getElementById('matchBody');
  if(!body) return;
  body.innerHTML =
    '<div class="mg-head"><button class="icon-btn" data-go="scr-games">←</button>' +
    '<div class="mg-title">🔗 Сопоставление</div>' +
    '<div class="mg-stat"><b id="mtDone">0</b>/6 пар · <span id="mtMoves">0</span> ходов</div></div>' +
    '<div class="mg-note" id="mtWhat"></div>' +
    '<div id="mtBody"></div>' +
    '<div class="mg-fin" id="mtFin" style="display:none"></div>';
  M = null;
  mtRound();
}
function stopMatch(){ M = null; }
function mtRound(){
  var pool = A.pools(2).cum.filter(function(w){ return wChars(w) && w.r; });
  var act = shuffle(learnActiveWords('cn', pool)).slice(0, 6), chosen = {}, i;
  for(i = 0; i < act.length; i++) chosen[act[i].h] = 1;
  var restPool = shuffle(pool.filter(function(w){ return !chosen[w.h]; }));
  var words = shuffle(act.concat(restPool.slice(0, 6 - act.length)));
  if(words.length < 6){ stopMatch(); return; }
  var mode = rnd(['h2r', 'r2h']);
  M = {words:words, mode:mode, sel:-1, matched:0, moves:0, wrong:0,
       done:[false, false, false, false, false, false],
       rorder:shuffle([0, 1, 2, 3, 4, 5]),   // порядок правых вариантов фиксируется на раунд
       over:false};
  var what = document.getElementById('mtWhat');
  if(what){
    what.textContent = (mode === 'h2r' ? 'Иероглиф и пиньинь слева ↔ перевод справа' :
                        'Перевод слева ↔ иероглиф и пиньинь справа') +
      '. Кликни слева, потом справа — соедини все 6 пар. Каждая пара получает свой цвет!';
  }
  mtPaint();
}
/* цвета пар: одинаковые у левой и правой карточки одной пары, у разных пар — разные */
var MT_COLORS = [
  {bg:'#FFCDD2', bd:'#C62828', tx:'#8E0000'},   // красный
  {bg:'#C8E6C9', bd:'#2E7D32', tx:'#1B5E20'},   // зелёный
  {bg:'#BBDEFB', bd:'#1565C0', tx:'#0D47A1'},   // синий
  {bg:'#E1BEE7', bd:'#6A1B9A', tx:'#4A148C'},   // фиолетовый
  {bg:'#FFE0B2', bd:'#E65100', tx:'#BF360C'},   // оранжевый
  {bg:'#B2DFDB', bd:'#00695C', tx:'#004D40'}    // бирюзовый
];
function mtStyle(i){
  var c = MT_COLORS[i % MT_COLORS.length];
  return ' style="background:' + c.bg + ';border-color:' + c.bd + ';box-shadow:3px 3px 0 ' + c.bd + ';color:' + c.tx + '"';
}
function mtHanHtml(w){
  var s = wChars(w), py = w.p || '';
  return '<span class="mt-han">' + esc(s) + '</span>' +
    (py ? '<span class="mt-pin">' + esc(py) + '</span>' : '');
}
function mtPaint(){
  var el = document.getElementById('mtBody');
  if(!el || !M) return;
  var left = '', right = '', i, k;
  for(i = 0; i < 6; i++){
    var w = M.words[i];
    // китайская сторона всегда показывает иероглиф + пиньинь под ним (и в режиме «перевод ↔ китайский»)
    var lt = M.mode === 'r2h' ? esc(w.r) : mtHanHtml(w);
    left += '<button class="mg-mitem' + (M.mode !== 'r2h' ? ' zh' : ' ru') +
      (M.done[i] ? ' ok' : (M.sel === i ? ' sel' : '')) + '"' + (M.done[i] ? mtStyle(i) : '') +
      ' data-mt-l="' + i + '">' + lt + '</button>';
  }
  for(k = 0; k < 6; k++){
    i = M.rorder[k];
    right += '<button class="mg-mitem' + (M.mode === 'r2h' ? ' zh' : '') + (M.done[i] ? ' ok' : '') + '"' +
      (M.done[i] ? mtStyle(i) : '') +
      ' data-mt-r="' + i + '">' + (M.mode === 'r2h' ? mtHanHtml(M.words[i]) : esc(M.words[i].r)) + '</button>';
  }
  el.innerHTML = '<div class="mg-mgrid">' + left + '</div><div class="mg-mgrid">' + right + '</div>';
  var mv = document.getElementById('mtMoves'), dn = document.getElementById('mtDone');
  if(mv) mv.textContent = M.moves;
  if(dn) dn.textContent = M.matched;
}
function mtClickL(i){
  if(!M || M.over || M.done[i]) return;
  M.sel = (M.sel === i) ? -1 : i;
  mtPaint();
}
function mtClickR(i){
  if(!M || M.over || M.done[i] || M.sel < 0) return;
  var l = M.sel;
  M.moves++;
  if(l === i){
    M.done[i] = true; M.matched++; M.sel = -1;
    blip(true);
    A.speak(wChars(M.words[i]), 'cn');
    learnHit('cn', M.words[i], 'gmatch', true);
    mtPaint();
    if(M.matched >= 6) mtWin();
  }else{
    blip(false);
    M.wrong = (M.wrong || 0) + 1;
    var wl = M.words[l], wr = M.words[i];
    if(wl){ markWeak('cn:' + wl.h, wl.h + ' ' + (wl.p || '') + ' — ' + wl.r, 'match'); learnHit('cn', wl, 'gmatch', false); }
    if(wr){ markWeak('cn:' + wr.h, wr.h + ' ' + (wr.p || '') + ' — ' + wr.r, 'match'); learnHit('cn', wr, 'gmatch', false); }
    M.sel = -1;
    mtPaint();
    var le = document.querySelector('[data-mt-l="' + l + '"]');
    var re = document.querySelector('[data-mt-r="' + i + '"]');
    if(le) le.classList.add('bad');
    if(re) re.classList.add('bad');
    (function(a, b){
      setTimeout(function(){
        if(a) a.classList.remove('bad');
        if(b) b.classList.remove('bad');
      }, 450);
    })(le, re);
  }
}
function mtWin(){
  if(!M || M.over) return;
  M.over = true;
  var rec = saveRec('match', M.moves, 'min');
  gsAdd('match', 6, M.wrong || 0, {best: rec.best});
  var fin = document.getElementById('mtFin');
  if(fin){
    fin.style.display = 'block';
    fin.innerHTML = '<h3>🎉 Все пары найдены!</h3>' +
      '<p>Ходов: <b>' + M.moves + '</b> (минимум — 6)<br>' +
      'Лучший результат: <b>' + rec.best + ' ходов</b>' + (rec.isRec ? ' 🏆 новый!' : '') + '</p>' +
      '<div class="row2"><button class="btn know" data-mt="again">Ещё раз</button>' +
      '<button class="btn" data-go="scr-games">В меню</button></div>';
  }
  fanfare();
}

/* ================= ОДЕНЬ ГЕРОЯ ================= */
/* Сцены: слоты-подсказки + пул слов (цели + дистракторы из других тем).
   Словарь: h — иероглифы, e — эмодзи, r — перевод, p/ja/ko — озвучка и письмо. */
var DR_SRC = [
 {h:'外套', e:'🧥', r:'куртка',      p:'wàitào',  ja:'上着（うわぎ） - uwagi',            ko:'외투 - oetoe'},
 {h:'裤子', e:'👖', r:'брюки',       p:'kùzi',    ja:'ズボン - zubon',                  ko:'바지 - baji'},
 {h:'鞋子', e:'👟', r:'обувь',       p:'xiézi',   ja:'靴（くつ） - kutsu',              ko:'신발 - sinbal'},
 {h:'袜子', e:'🧦', r:'носки',       p:'wàzi',    ja:'靴下（くつした） - kutsushita',   ko:'양말 - yangmal'},
 {h:'帽子', e:'🧢', r:'шапка',       p:'màozi',   ja:'帽子（ぼうし） - boushi',         ko:'모자 - moja'},
 {h:'手套', e:'🧤', r:'перчатки',    p:'shǒutào', ja:'手袋（てぶくろ） - tebukuro',     ko:'장갑 - janggap'},
 {h:'围巾', e:'🧣', r:'шарф',        p:'wéijīn',  ja:'マフラー - mafuraa',              ko:'목도리 - mokdori'},
 {h:'眼镜', e:'👓', r:'очки',        p:'yǎnjìng', ja:'眼鏡（めがね） - megane',         ko:'안경 - angyeong'},
 {h:'毛衣', e:'🧶', r:'свитер',      p:'máoyī',   ja:'セーター - seetaa',               ko:'스웨터 - seweoteo'},
 {h:'衬衫', e:'👔', r:'рубашка',     p:'chènshān',ja:'シャツ - shatsu',                 ko:'셔츠 - syecheu'},
 {h:'裙子', e:'👗', r:'юбка',        p:'qúnzi',   ja:'スカート - sukaato',              ko:'치마 - chima'},
 {h:'手表', e:'⌚', r:'часы',         p:'shǒubiǎo',ja:'腕時計（うでどけい） - ude dokei', ko:'손목시계 - sonmok sigye'},
 {h:'雨伞', e:'☂️', r:'зонт',        p:'yǔsǎn',   ja:'傘（かさ） - kasa',               ko:'우산 - usan'},
 {h:'包',   e:'👜', r:'сумка',       p:'bāo',     ja:'袋（ふくろ） - fukuro',           ko:'가방 - gabang'},
 {h:'苹果', e:'🍎', r:'яблоко',      p:'píngguǒ', ja:'りんご - ringo',                  ko:'사과 - sagwa'},
 {h:'猫',   e:'🐱', r:'кошка',       p:'māo',     ja:'猫（ねこ） - neko',               ko:'고양이 - goyangi'},
 {h:'狗',   e:'🐶', r:'собака',      p:'gǒu',     ja:'犬（いぬ） - inu',                ko:'개 - gae'},
 {h:'书',   e:'📖', r:'книга',       p:'shū',     ja:'本（ほん） - hon',                ko:'책 - chaek'},
 {h:'米饭', e:'🍚', r:'рис',         p:'mǐfàn',   ja:'ご飯（ごはん） - gohan',          ko:'밥 - bap'},
 {h:'学校', e:'🏫', r:'школа',       p:'xuéxiào', ja:'学校（がっこう） - gakkou',       ko:'학교 - hakgyo'},
 {h:'汽车', e:'🚗', r:'машина',      p:'qìchē',   ja:'自動車（じどうしゃ） - jidousha', ko:'자동차 - jadongcha'},
 {h:'牛奶', e:'🥛', r:'молоко',      p:'niúnǎi',  ja:'牛乳（ぎゅうにゅう） - gyuunyuu', ko:'우유 - uyu'},
 {h:'鱼',   e:'🐟', r:'рыба',        p:'yú',      ja:'魚（さかな） - sakana',           ko:'물고기 - mulgogi'},
 {h:'老鼠', e:'🐭', r:'мышь',        p:'lǎoshǔ',  ja:'ネズミ - nezumi',                 ko:'쥐 - jwi'},
 {h:'尾巴', e:'🐾', r:'хвост',       p:'wěiba',   ja:'尻尾（しっぽ） - shippo',         ko:'꼬리 - kko ri'},
 {h:'可爱', e:'😺', r:'милая',       p:'kě\'ài',  ja:'可愛い（かわいい） - kawaii',     ko:'귀엽다 - gwiyopda'},
 {h:'水',   e:'💧', r:'вода',        p:'shuǐ',    ja:'水（みず） - mizu',               ko:'물 - mul'},
 {h:'老师', e:'👩‍🏫', r:'учитель',   p:'lǎoshī',  ja:'先生（せんせい） - sensei',       ko:'선생님 - seonsaengnim'},
 {h:'桌子', e:'🪑', r:'стол',        p:'zhuōzi',  ja:'机（つくえ） - tsukue',           ko:'책상 - chaeksang'},
 {h:'朋友', e:'🤝', r:'друг',        p:'péngyou', ja:'友達（ともだち） - tomodachi',    ko:'친구 - chingu'},
 {h:'医生', e:'🩺', r:'врач',        p:'yīshēng', ja:'医者（いしゃ） - isha',           ko:'의사 - uisa'},
 {h:'电视', e:'📺', r:'телевизор',   p:'diànshì', ja:'テレビ - terebi',                 ko:'텔레비전 - tellebijeon'},
 {h:'手机', e:'📱', r:'телефон',     p:'shǒujī',  ja:'携帯電話（けいたいでんわ） - keitai denwa', ko:'휴대전화 - hyudaejeonhwa'},
 {h:'起床', e:'⏰', r:'встаю',        p:'qǐchuáng',ja:'起きる（おきる） - okiru',        ko:'일어나다 - ireonada'},
 {h:'刷牙', e:'🪥', r:'чищу зубы',   p:'shuā yá', ja:'歯を磨く（はをみがく） - ha o migaku', ko:'양치하다 - yangchihada'},
 {h:'吃饭', e:'🍳', r:'ем',          p:'chīfàn',  ja:'ご飯を食べる（ごはんをたべる） - gohan o taberu', ko:'밥을 먹다 - babeul meokda'},
 {h:'上课', e:'📚', r:'на занятия',  p:'shàngkè', ja:'授業を始める（じゅぎょうをはじめる） - jugyou o hajimeru', ko:'수업을 시작하다 - sueopeul sijakhada'},
 {h:'回家', e:'🏠', r:'домой',       p:'huí jiā', ja:'家に帰る（いえにかえる） - ie ni kaeru', ko:'집에 가다 - jibe gada'},
 {h:'睡觉', e:'🛏', r:'спать',       p:'shuìjiào',ja:'寝る（ねる） - neru',             ko:'자다 - jada'},
 {h:'跑步', e:'🏃', r:'бегать',      p:'pǎobù',   ja:'ランニング - ranningu',           ko:'달리기 - dalligi'},
 {h:'唱歌', e:'🎤', r:'петь',        p:'chànggē', ja:'歌う（うたう） - utau',           ko:'노래하다 - noraehada'},
 {h:'做饭', e:'🍲', r:'готовить',    p:'zuòfàn',  ja:'料理を作る（りょうりをつくる） - ryouri o tsukuru', ko:'요리하다 - yori hada'},
 {h:'洗澡', e:'🛁', r:'мыться',      p:'xǐzǎo',   ja:'入浴（にゅうよく） - nyūyoku',    ko:'목욕하다 - mogyokhada'},
 {h:'鸟',   e:'🐦', r:'птица',       p:'niǎo',    ja:'鳥（とり） - tori',               ko:'새 - sae'}
];
var DR_WORDS = {};
(function(){ for(var i = 0; i < DR_SRC.length; i++) DR_WORDS[DR_SRC[i].h] = DR_SRC[i]; })();

var SCENES = [
 { id:'clothes', hero:'🧍', title:'Собираемся на улицу',
   note:'В китайском одежду «надевают» через 穿, а аксессуары — через 戴. Найди для каждого слота своё слово.',
   slots:[
     {emoji:'🧥', key:'外套', verb:'穿', cue:'надеваю (одежда)'},
     {emoji:'👖', key:'裤子', verb:'穿', cue:'надеваю (одежда)'},
     {emoji:'👟', key:'鞋子', verb:'穿', cue:'надеваю (одежда)'},
     {emoji:'🧦', key:'袜子', verb:'穿', cue:'надеваю (одежда)'},
     {emoji:'🧢', key:'帽子', verb:'戴', cue:'надеваю (аксессуар)'},
     {emoji:'🧤', key:'手套', verb:'戴', cue:'надеваю (аксессуар)'},
     {emoji:'🧣', key:'围巾', verb:'戴', cue:'надеваю (аксессуар)'},
     {emoji:'👓', key:'眼镜', verb:'戴', cue:'надеваю (аксессуар)'}
   ],
   extra:['毛衣','衬衫','裙子','手表','雨伞','包','苹果','猫','狗','书','米饭','学校','汽车','牛奶'] },
 { id:'cat', hero:'🐱', title:'Всё о кошке',
   note:'Собери вокруг кошки слова, которые к ней подходят. Лишние слова из других тем — обманки.',
   slots:[
     {emoji:'🐱', key:'猫',   cue:'Кто это?'},
     {emoji:'🐟', key:'鱼',   cue:'Что любит есть?'},
     {emoji:'🥛', key:'牛奶', cue:'Что пьёт?'},
     {emoji:'🐭', key:'老鼠', cue:'Кого ловит?'},
     {emoji:'🐾', key:'尾巴', cue:'Чем виляет?'},
     {emoji:'😺', key:'可爱', cue:'Какая она?'}
   ],
   extra:['狗','鸟','苹果','米饭','水','老师','学校','汽车','书','桌子','朋友','医生','电视','手机','帽子','外套'] },
 { id:'morning', hero:'🌅', title:'Моё утро',
   note:'Расположи дела по порядку дня: подбери к каждому слоту подходящий глагол или слово.',
   slots:[
     {emoji:'⏰', key:'起床', cue:'Просыпаюсь'},
     {emoji:'🪥', key:'刷牙', cue:'Чищу зубы'},
     {emoji:'🍳', key:'吃饭', cue:'Завтракаю'},
     {emoji:'📚', key:'上课', cue:'Иду на занятия'},
     {emoji:'🏠', key:'回家', cue:'Возвращаюсь домой'},
     {emoji:'🛏', key:'睡觉', cue:'Ложусь спать'}
   ],
   extra:['跑步','唱歌','做饭','洗澡','苹果','牛奶','学校','老师','书','汽车','猫','狗','桌子','电视','手机','朋友'] }
];

function locWord(key, lang){
  var w = DR_WORDS[key] || {h:key, e:'', r:key, p:'', ja:key, ko:key};
  if(lang === 'ja'){
    var a = String(w.ja).split(' - ');
    var base = a[0].replace(/（[^）]*）/g, '');
    var kana = (a[0].match(/（([^）]*)）/) || [])[1] || '';
    return {txt:base, rom:(kana ? kana + ' · ' : '') + (a[1] || ''), say:base};
  }
  if(lang === 'ko'){
    var b = String(w.ko).split(' - ');
    return {txt:b[0], rom:b[1] || '', say:b[0]};
  }
  return {txt:w.h, rom:w.p || '', say:w.h};
}
function drLangKey(){ return DR.lang === 'ja' ? 'ja' : (DR.lang === 'ko' ? 'ko' : 'cn'); }
function drSay(key){
  var w = DR_WORDS[key];
  if(w) A.speak(locWord(key, DR.lang).say, drLangKey());
}

function startDress(sceneIdx){
  stopDress();
  var body = document.getElementById('dressBody');
  if(!body) return;
  var st = loadState();
  var idx = (sceneIdx == null || isNaN(sceneIdx)) ? 0 : ((sceneIdx % SCENES.length) + SCENES.length) % SCENES.length;
  DR = {scene:idx, lang:st.drLang || 'cn', placed:{}, sel:null, selSlot:-1, errors:0, correct:0,
        finished:false, pool:[], t0:Date.now()};
  body.innerHTML =
    '<div class="mg-head"><button class="icon-btn" data-go="scr-games">←</button>' +
    '<div class="mg-title">👕 Одень героя</div>' +
    '<div class="mg-stat">🎁 <b id="drAw">' + awards(st, 'dress') + '</b></div></div>' +
    '<div class="dr-top"><div class="dr-langs">' +
    '<button data-dr-lang="cn" class="' + (DR.lang === 'cn' ? 'on' : '') + '">🇨🇳 中文</button>' +
    '<button data-dr-lang="ja" class="' + (DR.lang === 'ja' ? 'on' : '') + '">🇯🇵 日本語</button>' +
    '<button data-dr-lang="ko" class="' + (DR.lang === 'ko' ? 'on' : '') + '">🇰🇷 한국어</button>' +
    '</div></div>' +
    '<div class="mg-note" id="drNote"></div>' +
    '<div class="dr-bar"><i id="drBar"></i></div>' +
    '<div class="dr-stage" id="drStage"></div>' +
    '<div class="dr-pool-head" id="drPoolHead"></div>' +
    '<div class="dr-pool" id="drPool"></div>' +
    '<div class="mg-fin" id="drFin" style="display:none"></div>';
  drNewRound();
}
function stopDress(){ DR = null; }
function drNewRound(){
  if(!DR) return;
  var sc = SCENES[DR.scene];
  DR.placed = {}; DR.sel = null; DR.selSlot = -1; DR.errors = 0; DR.correct = 0; DR.finished = false; DR.t0 = Date.now();
  var keys = [], seen = {}, i;
  for(i = 0; i < sc.slots.length; i++){ if(!seen[sc.slots[i].key]){ seen[sc.slots[i].key] = 1; keys.push(sc.slots[i].key); } }
  for(i = 0; i < sc.extra.length; i++){ if(DR_WORDS[sc.extra[i]] && !seen[sc.extra[i]]){ seen[sc.extra[i]] = 1; keys.push(sc.extra[i]); } }
  DR.pool = shuffle(keys);
  var fin = document.getElementById('drFin');
  if(fin){ fin.style.display = 'none'; fin.innerHTML = ''; }
  drPaint();
}
function drPaint(){
  if(!DR) return;
  var sc = SCENES[DR.scene], lang = DR.lang;
  var note = document.getElementById('drNote');
  if(note) note.innerHTML = '<b>' + esc(sc.title) + '.</b> ' + esc(lang === 'cn' ? sc.note : 'Нажми слово, затем подходящий слот (или наоборот). Лишние слова — обманки.');
  var total = sc.slots.length, found = 0, i;
  for(i = 0; i < total; i++) if(DR.placed[i]) found++;
  var bar = document.getElementById('drBar');
  if(bar) bar.style.width = (total ? found / total * 100 : 0) + '%';

  // слоты: герой сверху, слоты крупной сеткой 2×N (на широком экране 4×N)
  var slotsH = '', used = {};
  for(i = 0; i < total; i++){
    var s = sc.slots[i], key = DR.placed[i], w = DR_WORDS[s.key] || {e:s.emoji, r:''};
    var cls = 'dr-slot' + (key ? ' dr-filled' : '') + (DR.selSlot === i ? ' dr-selslot' : '') +
      (s.verb === '戴' ? ' dr-acc' : (s.verb === '穿' ? ' dr-cloth' : ''));
    if(key) used[key] = 1;
    var cue = (lang === 'cn' && s.verb) ? ('我' + s.verb + ' ___') : s.cue;
    var inner;
    if(key){
      var lw = locWord(key, lang), dw = DR_WORDS[key] || {e:s.emoji, r:''};
      inner = '<span class="dr-slot-emoji">' + dw.e + '</span>' +
        '<span class="dr-slot-word">' + esc(lw.txt) + '</span>' +
        '<span class="dr-slot-rom">' + esc(lw.rom || dw.r) + '</span>' +
        '<span class="dr-slot-ru">' + esc(dw.r) + '</span>';
    }else{
      inner = '<span class="dr-slot-emoji">' + s.emoji + '</span>' +
        '<span class="dr-slot-cue">' + esc(cue) + '</span>' +
        '<span class="dr-slot-q">?</span>';
    }
    slotsH += '<button class="' + cls + '" data-dr-slot="' + i + '">' + inner + '</button>';
  }
  var stage = document.getElementById('drStage');
  if(stage){
    stage.innerHTML = '<div class="dr-hero"><div class="dr-hero-emoji">' + sc.hero + '</div>' +
      '<div class="dr-hero-info"><div class="dr-hero-txt">' + found + ' / ' + total + '</div>' +
      '<div class="dr-hero-sub">' + esc(sc.title) + '</div></div></div>' +
      '<div class="dr-slots">' + slotsH + '</div>';
  }

  // пул слов
  var pool = document.getElementById('drPool');
  if(pool){
    var old = pool.scrollTop, ph = '', n = 0;
    for(i = 0; i < DR.pool.length; i++){
      var k = DR.pool[i];
      if(used[k]) continue;
      n++;
      var ww = DR_WORDS[k], lww = locWord(k, lang);
      var wcls = 'dr-word' + (DR.sel === k ? ' dr-sel' : '');
      ph += '<button class="' + wcls + '" draggable="true" data-dr-word="' + esc(k) + '">' +
        '<span class="dr-word-emoji">' + ww.e + '</span>' +
        '<span class="dr-word-main">' + esc(lww.txt) + '</span>' +
        '<span class="dr-word-rom">' + esc(lww.rom) + '</span>' +
        '<span class="dr-word-ru">' + esc(ww.r) + '</span></button>';
    }
    pool.innerHTML = ph;
    pool.scrollTop = old;
  }
  var head = document.getElementById('drPoolHead');
  if(head) head.innerHTML = 'Слова для выбора: <b>' + n + '</b> · выбрано: <b>' + (DR.sel ? esc(locWord(DR.sel, lang).txt) : '—') + '</b>';
}
function drToast(msg, ok){
  var el = document.getElementById('drFin');
  // отдельное маленькое сообщение над пулом
  var t = document.getElementById('drToast');
  if(!t){ t = document.createElement('div'); t.id = 'drToast'; t.className = 'dr-toast'; var pool = document.getElementById('drPool'); if(pool && pool.parentNode) pool.parentNode.insertBefore(t, pool); }
  if(!t) return;
  t.textContent = msg;
  t.className = 'dr-toast show' + (ok ? ' ok' : '');
  clearTimeout(drToast.t);
  drToast.t = setTimeout(function(){ if(t) t.className = 'dr-toast'; }, 1700);
}
function drClickWord(key){
  if(!DR || DR.finished) return;
  if(DR.selSlot >= 0){ drTryPlace(DR.selSlot, key); return; }
  DR.sel = (DR.sel === key) ? null : key;
  blip(true);
  if(DR.sel) drSay(key);
  drPaint();
}
function drClickSlot(si){
  if(!DR || DR.finished) return;
  var sc = SCENES[DR.scene];
  if(DR.placed[si]) return;
  if(DR.sel){ drTryPlace(si, DR.sel); return; }
  DR.selSlot = (DR.selSlot === si) ? -1 : si;
  drPaint();
}
function drLearn(key, ok){
  if(!DR || !key) return;
  var lw = locWord(key, DR.lang), dw = DR_WORDS[key] || {};
  learnHit(DR.lang, lw.txt, 'dress', ok, {rd:lw.rom, r:dw.r});
}
function drTryPlace(si, key){
  if(!DR || DR.finished) return;
  var s = SCENES[DR.scene].slots[si];
  if(!s || DR.placed[si]) return;
  if(key === s.key){
    DR.placed[si] = key; DR.sel = null; DR.selSlot = -1; DR.correct++;
    blip(true); drSay(key);
    DR.errors = DR.errors;  // без изменений
    drLearn(key, true);
    drPaint();
    drToast('Верно! ' + locWord(key, DR.lang).txt + ' — ' + (DR_WORDS[key] || {}).r, true);
    drCheckWin();
  }else{
    DR.errors++; DR.selSlot = -1;
    blip(false);
    var dw = DR_WORDS[key];
    if(dw) markWeak('dr:' + key, locWord(key, 'cn').txt + ' ' + (dw.p || '') + ' — ' + dw.r, 'dress');
    drLearn(key, false);
    drLearn(s.key, false);
    drPaint();
    var el = document.querySelector('#drStage [data-dr-slot="' + si + '"]');
    if(el){ el.classList.add('dr-bad'); setTimeout(function(){ if(el) el.classList.remove('dr-bad'); }, 420); }
    drToast('Не подходит. Подсказка: «' + s.cue + '»', false);
  }
}
function drCheckWin(){
  if(!DR) return;
  var sc = SCENES[DR.scene], i, all = true;
  for(i = 0; i < sc.slots.length; i++) if(!DR.placed[i]){ all = false; break; }
  if(!all) return;
  DR.finished = true;
  addAward('dress', 1);
  bumpParties();
  gsAdd('dress', DR.correct, DR.errors);
  var st = loadState();
  var aw = document.getElementById('drAw');
  if(aw) aw.textContent = awards(st, 'dress');
  var secs = Math.max(1, Math.round((Date.now() - DR.t0) / 1000));
  var acc = DR.correct + DR.errors ? Math.round(DR.correct / (DR.correct + DR.errors) * 100) : 100;
  var weak = weakTop(st, 4);
  var weakTxt = '';
  if(weak.length){
    weakTxt = '<div class="mg-weak">🧠 Слабые места: ' + weak.map(function(x){ return esc(x.label) + ' ×' + x.n; }).join(' · ') + '</div>';
  }
  var fin = document.getElementById('drFin');
  if(fin){
    fin.style.display = 'block';
    fin.innerHTML = '<h3>🎉 ' + esc(SCENES[DR.scene].title) + ' — собрано!</h3>' +
      '<img class="pz-fin-img" alt="награда" src="data:image/svg+xml;utf8,' + encodeURIComponent(awardSVG(awards(st, 'dress') - 1)) + '">' +
      '<p>Найдено слов: <b>' + DR.correct + '</b> из ' + sc.slots.length + ' · точность: <b>' + acc + '%</b> · время: <b>' + secs + ' c</b>' +
      (DR.errors ? '<br>Ошибок: ' + DR.errors : '') +
      '<br>🎁 +1 награда (всего: ' + awards(st, 'dress') + ')</p>' + weakTxt +
      '<div class="row2"><button class="btn know" data-dr="next">Следующая тема →</button>' +
      '<button class="btn" data-dr="again">Ещё раз</button></div>' +
      '<div class="row2" style="margin-top:8px"><button class="btn ghost" data-go="scr-games">В меню</button></div>';
  }
  fanfare();
}

/* ================= МАДЖОНГ-СЛОВА ================= */
function mahChars(w){ return wChars(w); }
function mahPickWords(n){
  var pool = A.pools(2).cum.filter(function(w){
    var s = mahChars(w);
    return s.length === 2 && s === String(w.h || '').trim() && w.p && w.r;
  });
  pool = learnPrioritySort('cn', shuffle(pool));
  var out = [], used = {}, i, j;
  // 1) сначала берём слова без общих иероглифов (чистые пары)
  for(i = 0; i < pool.length && out.length < n; i++){
    var w = pool[i], s = mahChars(w);
    if(used[s.charAt(0)] || used[s.charAt(1)]) continue;
    used[s.charAt(0)] = 1; used[s.charAt(1)] = 1;
    out.push(w);
  }
  // 2) если таких не хватило — добираем остальные (общие иероглифы допустимы)
  if(out.length < n){
    var have = {};
    for(i = 0; i < out.length; i++) have[out[i].h] = 1;
    for(i = 0; i < pool.length && out.length < n; i++){
      if(have[pool[i].h]) continue;
      have[pool[i].h] = 1;
      out.push(pool[i]);
    }
  }
  return out;
}
function mahBlocked(t){
  if(t.layer !== 0) return false;
  for(var i = 0; i < MH.tiles.length; i++){
    var a = MH.tiles[i];
    if(!a.alive || a.layer !== 1) continue;
    var ox = Math.min(t.col + 1, a.col + 1) - Math.max(t.col, a.col);
    var oy = Math.min(t.row + 1, a.row + 1) - Math.max(t.row, a.row);
    if(ox > 0.25 && oy > 0.25) return true;
  }
  return false;
}
function mahSideOpen(t){
  var hasL = false, hasR = false;
  for(var i = 0; i < MH.tiles.length; i++){
    var a = MH.tiles[i];
    if(!a.alive || a === t || a.layer !== t.layer || a.row !== t.row) continue;
    if(Math.abs(a.col - (t.col - 1)) < 0.01) hasL = true;
    if(Math.abs(a.col - (t.col + 1)) < 0.01) hasR = true;
  }
  return !(hasL && hasR);
}
function mahFree(t){
  if(!(t && t.alive && mahSideOpen(t))) return false;
  if(MH && MH.unblock) return true;       // аварийный режим: ходов не осталось — снимаем «закрытость»
  return !mahBlocked(t);
}
function mahTile(id){
  for(var i = 0; i < MH.tiles.length; i++) if(MH.tiles[i].id === id) return MH.tiles[i];
  return null;
}
function mahFindPair(){
  var free = [], i, j;
  for(i = 0; i < MH.tiles.length; i++) if(mahFree(MH.tiles[i])) free.push(MH.tiles[i]);
  for(i = 0; i < free.length; i++){
    for(j = 0; j < free.length; j++){
      if(i === j) continue;
      if(MH.dict[free[i].ch + free[j].ch]) return [free[i], free[j]];
    }
  }
  return null;
}
function mahRepaintBoard(){
  var el = document.getElementById('mahBoard');
  if(!el || !MH) return;
  var h = '';
  for(var i = 0; i < MH.tiles.length; i++){
    var t = MH.tiles[i];
    if(!t.alive) continue;
    var cls = 'mah-tile mah-l' + t.layer + (mahFree(t) ? ' mah-free' : ' mah-blocked') +
      (MH.sel.indexOf(t.id) >= 0 ? ' mah-sel' : '');
    h += '<button class="' + cls + '" data-mah-tile="' + t.id + '" style="left:' + (t.col / 6 * 100) + '%;top:' + (t.row / 3 * 100) + '%">' +
      '<span class="mah-face"><span class="mah-hz">' + esc(t.ch) + '</span>' +
      (MH.pinMap && MH.pinMap[t.ch] ? '<span class="mah-py">' + esc(MH.pinMap[t.ch]) + '</span>' : '') +
      '</span></button>';
  }
  el.innerHTML = h;
}
function mahPaintGoals(){
  var el = document.getElementById('mahGoals');
  if(!el || !MH) return;
  var h = '';
  for(var i = 0; i < MH.words.length; i++){
    var w = MH.words[i], done = !!MH.solved[w.h];
    h += '<span class="mah-goal' + (done ? ' done' : '') + '">' +
      (done ? '<b>' + esc(w.h) + '</b> ' + esc(w.p || '') + ' — ' : '') + esc(w.r) + '</span>';
  }
  el.innerHTML = h;
}
function mahHud(){
  if(!MH) return;
  var sc = document.getElementById('mahScore'), cb = document.getElementById('mahCombo');
  if(sc) sc.textContent = MH.score;
  if(cb) cb.textContent = MH.combo > 1 ? ('🔥 серия ×' + MH.combo) : '';
}
function mahTick(){
  if(!MH || MH.over) return;
  var el = document.getElementById('mahTime');
  if(!el) return;
  var s = Math.floor((Date.now() - MH.t0) / 1000);
  el.textContent = Math.floor(s / 60) + ':' + (s % 60 < 10 ? '0' : '') + (s % 60);
}
function mahToast(msg){
  var el = document.getElementById('mahToast');
  if(!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(mahToast.t);
  mahToast.t = setTimeout(function(){ if(el) el.classList.remove('show'); }, 1700);
}
function mahPaint(){ mahRepaintBoard(); mahPaintGoals(); mahHud(); mahTick(); }

function startMah(){
  stopMah();
  var body = document.getElementById('mahBody');
  if(!body) return;
  var words = mahPickWords(12);
  if(words.length < 6){ body.innerHTML = '<div class="mg-note">Недостаточно слов для партии.</div>'; return; }
  var chars = [], i, r, c, k = 0;
  for(i = 0; i < words.length; i++){ var s = mahChars(words[i]); chars.push(s.charAt(0), s.charAt(1)); }
  chars = shuffle(chars);
  var tiles = [];
  for(r = 0; r < 3; r++) for(c = 0; c < 6; c++){
    if(k < chars.length) tiles.push({id:tiles.length, ch:chars[k++], layer:0, col:c, row:r, alive:true});
  }
  var topCols = [1.5, 2.5, 3.5], topRows = [0.5, 1.5];
  for(r = 0; r < topRows.length; r++) for(c = 0; c < topCols.length; c++){
    if(k < chars.length) tiles.push({id:tiles.length, ch:chars[k++], layer:1, col:topCols[c], row:topRows[r], alive:true});
  }
  var dict = {}, wordDefs = [];
  for(i = 0; i < words.length; i++){ dict[words[i].h] = words[i]; }
  MH = {words:words, dict:dict, tiles:tiles, pinMap:pinMapFor(words), sel:[], alive:tiles.length, solved:{}, unblock:false,
        ok:0, bad:0, moves:0, hints:0, shuffles:0, combo:0, maxCombo:0, score:0,
        over:false, t0:Date.now(), timer:0};
  body.innerHTML =
    '<div class="mg-head"><button class="icon-btn" data-go="scr-games">←</button>' +
    '<div class="mg-title">🀄 Маджонг-слова</div>' +
    '<div class="mg-stat">⭐ <b id="mahScore">0</b> · ⏱ <span id="mahTime">0:00</span></div></div>' +
    '<div class="mg-note">Найди на столе иероглифы для слов из списка и нажми их <b>по порядку</b>: ' +
    'например <b>睡</b>, затем <b>觉</b> — получится <b>睡觉</b> (спать). ' +
    'Под иероглифами — подсказка-пиньинь, как он читается. ' +
    'Нажимать можно только <b>свободные</b> плитки — крайние в ряду и верхние.</div>' +
    '<div class="mah-goals" id="mahGoals"></div>' +
    '<div class="mah-wrap"><div class="mah-board" id="mahBoard"></div></div>' +
    '<div class="mah-tools"><button class="btn-mini" data-mah="hint">💡 Подсказка</button>' +
    '<button class="btn-mini" data-mah="shuffle">🔀 Перемешать</button>' +
    '<span class="mah-combo" id="mahCombo"></span></div>' +
    '<div class="mah-toast" id="mahToast"></div>' +
    '<div class="mg-fin" id="mahFin" style="display:none"></div>';
  if(!mahFindPair()) mahShuffle(true);
  mahPaint();
  MH.timer = setInterval(mahTick, 500);
}
function stopMah(){
  if(!MH) return;
  MH.over = true;
  if(MH.timer) clearInterval(MH.timer);
  MH = null;
}
function mahShuffle(auto){
  if(!MH || MH.over) return false;
  var idxs = [], chars = [], i;
  for(i = 0; i < MH.tiles.length; i++){ if(MH.tiles[i].alive){ idxs.push(i); chars.push(MH.tiles[i].ch); } }
  if(idxs.length < 2) return false;
  var tries, ok = false;
  for(tries = 0; tries < 80; tries++){
    chars = shuffle(chars);
    for(i = 0; i < idxs.length; i++) MH.tiles[idxs[i]].ch = chars[i];
    if(mahFindPair()){ ok = true; break; }
  }
  if(!ok){
    // гарантированный ход: раскладываем иероглифы нерешённого слова на две свободные плитки
    var frees = [], others = [];
    for(i = 0; i < MH.tiles.length; i++){
      if(!MH.tiles[i].alive) continue;
      if(mahFree(MH.tiles[i])) frees.push(MH.tiles[i]); else others.push(MH.tiles[i]);
    }
    if(frees.length < 2){
      MH.unblock = true;
      frees = []; others = [];
      for(i = 0; i < MH.tiles.length; i++){
        if(!MH.tiles[i].alive) continue;
        if(mahFree(MH.tiles[i])) frees.push(MH.tiles[i]); else others.push(MH.tiles[i]);
      }
    }
    var target = null;
    for(i = 0; i < MH.words.length; i++){ if(!MH.solved[MH.words[i].h]){ target = MH.words[i]; break; } }
    if(target && frees.length >= 2){
      var tc = mahChars(target), c1 = tc.charAt(0), c2 = tc.charAt(1);
      var pool = [];
      for(i = 0; i < MH.tiles.length; i++) if(MH.tiles[i].alive) pool.push(MH.tiles[i].ch);
      var rm = function(ch){ var q = pool.indexOf(ch); if(q >= 0) pool.splice(q, 1); };
      rm(c1); rm(c2);
      pool = shuffle(pool);
      frees[0].ch = c1; frees[1].ch = c2;
      var rest = others.concat(frees.slice(2)), ri = 0;
      for(i = 0; i < rest.length; i++) rest[i].ch = pool[ri++] || '';
      ok = true;
    }
  }
  MH.sel = [];
  if(!auto){ MH.shuffles++; }
  if(!auto) mahPaint(); else { mahRepaintBoard(); mahPaintGoals(); mahHud(); }
  mahToast(auto ? (MH.unblock ? 'Ходов нет — все плитки открыты!' : 'Тупик — плитки перемешаны!') : 'Плитки перемешаны!');
  return ok;
}
function mahHint(){
  if(!MH || MH.over) return;
  var pair = mahFindPair();
  if(!pair){ mahShuffle(true); return; }
  MH.hints++;
  var pA = (MH.pinMap && MH.pinMap[pair[0].ch]) || '', pB = (MH.pinMap && MH.pinMap[pair[1].ch]) || '';
  mahToast('Подсказка: сначала «' + pair[0].ch + (pA ? ' (' + pA + ')' : '') + '», затем «' +
    pair[1].ch + (pB ? ' (' + pB + ')' : '') + '» = ' + (MH.dict[pair[0].ch + pair[1].ch] || {}).r);
  var els = [document.querySelector('[data-mah-tile="' + pair[0].id + '"]'),
             document.querySelector('[data-mah-tile="' + pair[1].id + '"]')];
  for(var i = 0; i < 2; i++) if(els[i]) els[i].classList.add('mah-hint');
  clearTimeout(mahHint.t);
  mahHint.t = setTimeout(function(){ for(var j = 0; j < 2; j++) if(els[j]) els[j].classList.remove('mah-hint'); }, 1500);
}
function mahClick(id){
  if(!MH || MH.over) return;
  var t = mahTile(id);
  if(!t || !t.alive) return;
  if(MH.sel.indexOf(id) >= 0){ MH.sel = []; mahRepaintBoard(); return; }
  if(!mahFree(t)){
    blip(false);
    mahToast('Плитка занята: нужна крайняя в ряду или без плиток сверху');
    var be = document.querySelector('[data-mah-tile="' + id + '"]');
    if(be){ be.classList.add('mah-bad'); setTimeout(function(){ if(be) be.classList.remove('mah-bad'); }, 380); }
    return;
  }
  if(MH.sel.length === 0){ MH.sel = [id]; blip(true); mahRepaintBoard(); return; }
  var a = mahTile(MH.sel[0]);
  var w1 = MH.dict[a.ch + t.ch], w2 = MH.dict[t.ch + a.ch];
  if(w1){ mahSolve(a, t, w1); return; }
  MH.bad++; MH.moves++; MH.combo = 0;
  blip(false);
  if(w2){ markWeak('cn:' + w2.h, w2.h + ' ' + (w2.p || '') + ' — ' + w2.r, 'mah'); learnHit('cn', w2, 'mah', false); }
  else markWeak('mah:' + a.ch + t.ch, a.ch + t.ch + ' — не слово', 'mah');
  if(w2){
    mahToast('Порядок важен: сначала «' + t.ch + '», потом «' + a.ch + '»');
  }else{
    mahToast('«' + a.ch + t.ch + '» — не слово');
  }
  MH.sel = [];
  mahPaint();
  var ea = document.querySelector('[data-mah-tile="' + a.id + '"]'), eb = document.querySelector('[data-mah-tile="' + t.id + '"]');
  if(ea) ea.classList.add('mah-bad');
  if(eb) eb.classList.add('mah-bad');
  setTimeout(function(){ if(ea) ea.classList.remove('mah-bad'); if(eb) eb.classList.remove('mah-bad'); }, 420);
}
function mahSolve(a, b, w){
  a.alive = false; b.alive = false;
  MH.alive -= 2; MH.sel = [];
  MH.ok++; MH.moves++; MH.combo++;
  if(MH.combo > MH.maxCombo) MH.maxCombo = MH.combo;
  MH.score += 100 + (MH.combo - 1) * 25;
  MH.solved[w.h] = true;
  blip(true);
  A.speak(wChars(w), 'cn', 'auto');
  learnHit('cn', w, 'mah', true);
  var ea = document.querySelector('[data-mah-tile="' + a.id + '"]'), eb = document.querySelector('[data-mah-tile="' + b.id + '"]');
  if(ea) ea.classList.add('mah-gone');
  if(eb) eb.classList.add('mah-gone');
  mahPaintGoals(); mahHud();
  mahToast('🎉 ' + w.h + ' ' + (w.p || '') + ' — ' + w.r);
  setTimeout(function(){
    if(!MH || MH.over) return;
    if(MH.alive <= 0){ mahWin(); return; }
    if(!mahFindPair()) mahShuffle(true); else mahRepaintBoard();
  }, 320);
}
function mahWin(){
  if(!MH || MH.over) return;
  MH.over = true;
  if(MH.timer) clearInterval(MH.timer);
  var secs = Math.max(1, Math.round((Date.now() - MH.t0) / 1000));
  var rec = saveRec('mah', MH.score, 'max');
  addAward('mah', 1);
  gsAdd('mah', MH.ok, MH.bad, {bestTime: secs, best: rec.best});
  var acc = MH.ok + MH.bad ? Math.round(MH.ok / (MH.ok + MH.bad) * 100) : 100;
  var st = loadState();
  var weak = weakTop(st, 4);
  var weakTxt = weak.length ? '<div class="mg-weak">🧠 Слабые места: ' + weak.map(function(x){ return esc(x.label) + ' ×' + x.n; }).join(' · ') + '</div>' : '';
  var fin = document.getElementById('mahFin');
  if(fin){
    fin.style.display = 'block';
    fin.innerHTML = '<h3>🀄 Стол разобран!</h3>' +
      '<img class="pz-fin-img" alt="награда" src="data:image/svg+xml;utf8,' + encodeURIComponent(awardSVG(awards(st, 'mah') - 1)) + '">' +
      '<p>Очки: <b>' + MH.score + '</b> · слов собрано: <b>' + MH.ok + '</b> · точность: <b>' + acc + '%</b><br>' +
      'Время: <b>' + secs + ' c</b> · лучшая серия: <b>×' + MH.maxCombo + '</b>' +
      (MH.hints ? ' · подсказок: ' + MH.hints : '') +
      '<br>🏆 Рекорд: <b>' + rec.best + '</b>' + (rec.isRec ? ' — новый!' : '') +
      '<br>🎁 +1 награда (всего: ' + awards(st, 'mah') + ')</p>' + weakTxt +
      '<div class="row2"><button class="btn know" data-mah="again">Ещё партия</button>' +
      '<button class="btn" data-go="scr-games">В меню</button></div>';
  }
  fanfare();
}

/* ---------------- «Лунки тем» (CN): разложи слова по лункам-темам ---------------- */
/* Темы берём из всего словаря (INWORDS_DATA.topics), а не из фиксированного списка.
   Игрок сам выбирает, сколько слов практиковать в каждой теме. */
var TH_HOLES = 6;
var TH_NEED_DEF = 5;
var TH_NEED_OPTS = [3, 5, 10, 15, 20, 25];
var TH_EMOJI_RULES = [
  ['фрукт', '🍎'], ['овощ', '🥕'], ['животн', '🐾'], ['разведен', '🐾'],
  ['медицин', '🩺'], ['здоров', '🩺'], ['болезн', '🩺'], ['симптом', '🩺'], ['лечен', '🩺'],
  ['больниц', '🩺'], ['скорая', '🩺'], ['лекарств', '🩺'], ['восстановлен', '🩺'],
  ['одежд', '👕'], ['мода', '👕'],
  ['тело', '🧍'], ['телослож', '🧍'], ['орган', '🧍'], ['кость', '🧍'], ['мышц', '🧍'],
  ['семь', '👨‍👩‍👧'], ['родств', '👨‍👩‍👧'], ['родство', '👨‍👩‍👧'], ['мужчин', '👨‍👩‍👧'], ['любовь', '👨‍👩‍👧'], ['люди', '👨‍👩‍👧'],
  ['погод', '☀️'], ['сезон', '☀️'], ['метео', '☀️'], ['температур', '☀️'],
  ['врем', '🕐'], ['календар', '🕐'], ['год', '🕐'], ['месяц', '🕐'], ['сутк', '🕐'], ['час', '🕐'],
  ['период', '🕐'], ['срок', '🕐'], ['распорядок', '🕐'],
  ['еда', '🍚'], ['напитк', '🍚'], ['питани', '🍚'], ['приём пищи', '🍚'], ['блюд', '🍚'], ['вкус', '🍚'],
  ['спорт', '⚽'], ['чемпион', '⚽'], ['медал', '⚽'], ['команд', '⚽'], ['соревнован', '⚽'], ['арена', '⚽'],
  ['школ', '🏫'], ['учёб', '🏫'], ['кампус', '🏫'], ['класс', '🏫'], ['занят', '🏫'], ['курс', '🏫'],
  ['каникул', '🏫'], ['дисциплин', '🏫'], ['экзамен', '🏫'], ['поступлен', '🏫'], ['учебник', '🏫'],
  ['лексик', '🏫'], ['письменност', '🏫'],
  ['професс', '💼'], ['работ', '💼'], ['карьер', '💼'], ['должност', '💼'], ['найм', '💼'],
  ['госслужб', '💼'], ['руководств', '💼'], ['аттестац', '💼'], ['зарплат', '💼'], ['увольнен', '💼'],
  ['предпринимат', '💼'], ['организац', '💼'], ['исполнен', '💼'], ['документ', '💼'], ['договор', '💼'],
  ['компьютер', '💻'], ['интернет', '💻'], ['систем', '💻'], ['программ', '💻'], ['операц', '💻'],
  ['связь', '💻'], ['устройств', '💻'], ['технолог', '💻'], ['инновац', '💻'], ['разработк', '💻'],
  ['эксплуатац', '💻'], ['прибор', '💻'], ['электричеств', '💻'], ['сми', '💻'], ['медиа', '💻'],
  ['поездк', '✈️'], ['багаж', '✈️'], ['отели', '✈️'], ['туризм', '✈️'], ['номера', '✈️'], ['турагентств', '✈️'],
  ['транспорт', '🚌'], ['дорог', '🚌'], ['движен', '🚌'], ['вожден', '🚌'], ['останов', '🚌'], ['поезд', '🚌'],
  ['город', '🏙️'], ['улиц', '🏙️'], ['здан', '🏙️'], ['направлен', '🏙️'], ['положен', '🏙️'],
  ['здесь', '🏙️'], ['вокруг', '🏙️'], ['внутри', '🏙️'], ['расстоян', '🏙️'], ['границ', '🏙️'], ['пригород', '🏙️'], ['места', '🏙️'],
  ['дом', '🏠'], ['мебел', '🏠'], ['аренд', '🏠'], ['хозяйств', '🏠'], ['ремонт', '🏠'],
  ['сосед', '🏠'], ['кухн', '🏠'], ['посуд', '🏠'], ['быт', '🏠'],
  ['страна', '🌍'], ['язык', '🌍'], ['родин', '🌍'], ['народ', '🌍'], ['национальн', '🌍'],
  ['финанс', '💰'], ['богатств', '💰'], ['экономик', '💰'], ['бизнес', '💰'], ['торговл', '💰'],
  ['логистик', '💰'], ['производств', '💰'], ['риск', '💰'], ['сделок', '💰'], ['затрат', '💰'], ['заключен', '💰'], ['рынок', '💰'],
  ['покупк', '🛒'], ['оплат', '🛒'], ['заказ', '🛒'], ['деньг', '🛒'], ['платеж', '🛒'], ['магазин', '🛒'],
  ['наличн', '🛒'], ['цен', '🛒'], ['товар', '🛒'], ['скидк', '🛒'],
  ['праздник', '🎉'], ['обыча', '🎉'], ['свадьб', '🎉'], ['религи', '🎉'], ['вера', '🎉'],
  ['искусств', '🎭'], ['культур', '🎭'], ['музык', '🎭'], ['опер', '🎭'], ['песн', '🎭'], ['кино', '🎭'],
  ['хобби', '🎭'], ['досуг', '🎭'], ['развлечен', '🎭'], ['творчеств', '🎭'], ['постановк', '🎭'],
  ['издание', '🎭'], ['съёмк', '🎭'], ['литератур', '🎭'], ['древност', '🎭'],
  ['эмоц', '😊'], ['характер', '😊'], ['чувств', '😊'], ['желан', '😊'], ['настро', '😊'], ['ощущен', '😊'],
  ['тревог', '😊'], ['сочувств', '😊'], ['выдержк', '😊'], ['мечты', '😊'], ['улыбк', '😊'], ['способност', '😊'], ['воля', '😊'],
  ['глагол', '🏃'],
  ['грамматическ', '🔤'], ['нареч', '🔤'], ['союз', '🔤'], ['частиц', '🔤'], ['служебн', '🔤'],
  ['предлог', '🔤'], ['местоимен', '🔤'], ['числит', '🔤'], ['счёт', '🔤'],
  ['речь', '💬'], ['общен', '💬'], ['письм', '💬'], ['выражен', '💬'], ['комментар', '💬'], ['болтовн', '💬'],
  ['мнен', '💬'], ['спор', '💬'], ['приветств', '💬'], ['вежлив', '💬'],
  ['война', '⚖️'], ['армия', '⚖️'], ['политик', '⚖️'], ['общество', '⚖️'], ['право', '⚖️'], ['суд', '⚖️'], ['оружие', '⚖️'], ['безопасн', '⚖️'],
  ['горы', '🌿'], ['природ', '🌿'], ['лес', '🌿'], ['растен', '🌿'], ['земл', '🌿'], ['водоём', '🌿'],
  ['океан', '🌿'], ['небо', '🌿'], ['экологи', '🌿'], ['чистот', '🌿'], ['мероприят', '🌿'], ['стихийн', '🌿'],
  ['цвет', '🎨'], ['размер', '📏'],
  ['качеств', '✨'], ['мораль', '✨'], ['дружб', '✨'], ['поведен', '✨'], ['принцип', '✨'], ['наград', '✨'],
  ['ограничен', '✨'], ['достоинств', '✨'], ['оценк', '✨'], ['свойств', '✨'], ['признак', '✨'], ['веществ', '✨'],
  ['изяществ', '✨'], ['недостатк', '✨'], ['согласован', '✨'], ['величие', '✨'], ['понят', '✨'], ['результат', '✨'],
  ['пригодн', '✨'], ['разнообраз', '✨'], ['типы', '✨'], ['условия', '✨'], ['целое', '✨'], ['категор', '✨'],
  ['мышлен', '🧠'], ['познан', '🧠']
];
var TH_EMOJI_FALLBACK = ['📚', '🌟', '🧩', '🗂️', '🎯', '✨', '🌍', '🧠'];
function thNeed(){
  var st = loadState(), n = parseInt(st.thNeed, 10);
  return TH_NEED_OPTS.indexOf(n) >= 0 ? n : TH_NEED_DEF;
}
function thSetNeed(n){
  n = parseInt(n, 10);
  if(TH_NEED_OPTS.indexOf(n) < 0) return;
  var st = loadState();
  st.thNeed = n;
  saveState(st);
}
/* сложность слов в «Лунках тем»: all / easy (HSK 1–2) / mid (HSK 3–4) / hard (HSK 5–6 и выше) */
var TH_DIFFS = [['all', 'Все'], ['easy', 'HSK 1–2'], ['mid', 'HSK 3–4'], ['hard', 'HSK 5–6']];
function thDiff(){
  var st = loadState(), d = st.thDiff, i;
  for(i = 0; i < TH_DIFFS.length; i++){ if(TH_DIFFS[i][0] === d) return d; }
  return 'all';
}
function thSetDiff(d){
  var ok = false, i;
  for(i = 0; i < TH_DIFFS.length; i++){ if(TH_DIFFS[i][0] === d) ok = true; }
  if(!ok) return;
  var st = loadState();
  st.thDiff = d;
  saveState(st);
}
function thDiffLabel(d){
  for(var i = 0; i < TH_DIFFS.length; i++){ if(TH_DIFFS[i][0] === d) return TH_DIFFS[i][1]; }
  return 'Все';
}
function thWordDiffOk(w, diff){
  if(!diff || diff === 'all') return true;
  var l = parseInt(w && w.l, 10), g = '';
  if(!(l >= 1)) return false;
  if(l <= 2) g = 'easy'; else if(l <= 4) g = 'mid'; else g = 'hard';
  return g === diff;
}
/* выбранные пользователем темы (id тем словаря), не больше TH_HOLES */
function thPickedTopics(){
  var st = loadState(), a = st.thTopics, out = [], i, n;
  if(!a || !a.length) return out;
  for(i = 0; i < a.length && out.length < TH_HOLES; i++){
    n = parseInt(a[i], 10);
    if(n >= 0 && out.indexOf(n) < 0) out.push(n);
  }
  return out;
}
function thSetPickedTopics(arr){
  var st = loadState();
  st.thTopics = (arr || []).slice(0, TH_HOLES);
  saveState(st);
}
function thGoodWord(w){
  if(!w || !w.h || !w.p || !w.r) return false;
  var s = wChars(w), r = String(w.r).trim();
  if(!s || s.length < 1 || s.length > 4) return false;
  if(/[^\u4e00-\u9fff]/.test(s)) return false;
  if(!r || r.length > 30 || /[\/()（）0-9a-zA-Z]/.test(r)) return false;
  return true;
}
function thTopicName(title){
  var t = String(title || '').trim(), parts = t.split(/\s+-\s+/);
  return (parts.length > 1 ? parts[parts.length - 1] : t).trim() || 'Тема';
}
function thTopicEmoji(name, idx){
  var low = String(name || '').toLowerCase();
  for(var i = 0; i < TH_EMOJI_RULES.length; i++){
    if(low.indexOf(TH_EMOJI_RULES[i][0]) >= 0) return TH_EMOJI_RULES[i][1];
  }
  return TH_EMOJI_FALLBACK[Math.abs(idx || 0) % TH_EMOJI_FALLBACK.length];
}
function thPileItem(id){
  if(!H) return null;
  for(var i = 0; i < H.pile.length; i++){ if(H.pile[i].id === id) return H.pile[i]; }
  return null;
}
/* Все темы словаря, в которых набирается need подходящих слов.
   Слова, встречающиеся сразу в нескольких темах, исключаем: у слова должна быть
   ровно одна правильная лунка. */
function thCandidates(need, diff){
  need = need || TH_NEED_DEF;
  diff = diff || 'all';
  var D = window.INWORDS_DATA, src = (D && D.topics) || [];
  var cands = [], allH = {}, ti, i, j;
  for(ti = 0; ti < src.length; ti++){
    var tp = src[ti];
    if(!tp || !tp.w || !tp.w.length) continue;
    var ws = [], seen = {};
    for(i = 0; i < tp.w.length; i++){
      var w = tp.w[i];
      if(!thGoodWord(w)) continue;
      if(!thWordDiffOk(w, diff)) continue;
      var hk = wChars(w);
      if(seen[hk]) continue;
      seen[hk] = 1;
      ws.push(w);
    }
    if(ws.length < need) continue;
    for(i = 0; i < ws.length; i++){ hk = wChars(ws[i]); allH[hk] = (allH[hk] || 0) + 1; }
    var name = thTopicName(tp.t);
    cands.push({id:ti, name:name, emoji:thTopicEmoji(name, ti), words:ws});
  }
  var uniq = [];
  for(i = 0; i < cands.length; i++){
    var c0 = cands[i], uw = [];
    for(j = 0; j < c0.words.length; j++){ if(allH[wChars(c0.words[j])] === 1) uw.push(c0.words[j]); }
    if(uw.length >= need) uniq.push({id:c0.id, name:c0.name, emoji:c0.emoji, words:shuffle(uw)});
  }
  return shuffle(uniq);
}
/* темы для партии: выбранные пользователем (до 6) или случайные 6 из подходящих под сложность */
function thPickTopics(need, diff, chosen){
  need = need || TH_NEED_DEF;
  diff = diff || 'all';
  if(chosen == null) chosen = thPickedTopics();
  var all = thCandidates(need, diff), holes = [], usedH = {}, i, j, pool = [];
  // слова «в процессе» — в приоритете: сначала темы, где они есть
  var map = learnStateMap('cn'), act = {}, k;
  for(k in map){
    if(!map.hasOwnProperty(k) || !map[k] || !learnIsActiveEntry(map[k])) continue;
    act[k] = 1 + ((map[k].s && map[k].s.holes) || 0);
  }
  if(chosen && chosen.length){
    for(i = 0; i < chosen.length && pool.length < TH_HOLES; i++){
      for(j = 0; j < all.length; j++){ if(all[j].id === chosen[i]){ pool.push(all[j]); break; } }
    }
  }else{
    pool = all;
    for(i = 0; i < pool.length; i++){
      var cw = pool[i].words, an = 0;
      for(j = 0; j < cw.length; j++){ if(act[wChars(cw[j])]) an += act[wChars(cw[j])]; }
      pool[i]._an = an; pool[i]._i = i;
    }
    pool.sort(function(a, b){ return (b._an - a._an) || (a._i - b._i); });
  }
  for(i = 0; i < pool.length && holes.length < TH_HOLES; i++){
    var c = pool[i], aw = [], rw = [];
    for(j = 0; j < c.words.length; j++){ (act[wChars(c.words[j])] ? aw : rw).push(c.words[j]); }
    aw.sort(function(a, b){ return act[wChars(b)] - act[wChars(a)]; });
    var order = aw.concat(rw), picked = [];
    for(j = 0; j < order.length && picked.length < need; j++){
      var s = wChars(order[j]);
      if(usedH[s]) continue;
      usedH[s] = 1; picked.push(order[j]);
    }
    if(picked.length < need) continue;
    holes.push({name:c.name, emoji:c.emoji, words:[], need:need, done:false, picked:picked});
  }
  return holes;
}
function thSetupInfoHtml(need, diff, chosen){
  diff = diff || thDiff();
  if(chosen == null) chosen = thPickedTopics();
  var cands = thCandidates(need, diff), byId = {}, okChosen = [], i;
  for(i = 0; i < cands.length; i++) byId[cands[i].id] = 1;
  for(i = 0; i < chosen.length; i++) if(byId[chosen[i]]) okChosen.push(chosen[i]);
  var holes = okChosen.length ? okChosen.length : Math.min(TH_HOLES, cands.length);
  var D = window.INWORDS_DATA, all = (D && D.topics) ? D.topics.length : 0;
  return 'В партии: <b>' + holes + ' ' + thTopicsLabel(holes) + ' × ' + need + ' ' + thWordsLabel(need) + ' = ' + (holes * need) + ' слов</b>' +
    (diff !== 'all' ? ' · сложность: <b>' + thDiffLabel(diff) + '</b>' : '') +
    (okChosen.length ? ' · выбрано тем: <b>' + okChosen.length + '</b>' : '') + '<br>' +
    'Подходящих тем' + (diff !== 'all' ? ' (' + thDiffLabel(diff) + ')' : ' в словаре') + ': <b>' + cands.length + '</b> из ' + all +
    (okChosen.length || !cands.length ? '' : ' · без выбора темы выберутся случайно');
}
function thWordsLabel(n){ return n === 3 ? 'слова' : 'слов'; }
function thTopicsLabel(n){ return n === 1 ? 'тема' : (n >= 2 && n <= 4 ? 'темы' : 'тем'); }
/* экран настройки перед партией: сложность, число слов на тему и выбор конкретных тем */
function openHoles(){
  stopHoles();
  var body = document.getElementById('holesBody');
  if(!body) return;
  var need = thNeed(), diff = thDiff(), picked = thPickedTopics(), st = loadState(), rec = (st.rec || {}).holes || 0;
  var cands = thCandidates(need, diff), byId = {}, i;
  for(i = 0; i < cands.length; i++) byId[cands[i].id] = 1;
  var valid = [];
  for(i = 0; i < picked.length; i++){ if(byId[picked[i]] && valid.indexOf(picked[i]) < 0) valid.push(picked[i]); }
  if(valid.length !== picked.length) thSetPickedTopics(valid);
  var sel = {};
  for(i = 0; i < valid.length; i++) sel[valid[i]] = 1;
  var sorted = cands.slice().sort(function(a, b){ return a.id - b.id; });
  var h = '<div class="mg-head"><button class="icon-btn" data-go="scr-games">←</button>' +
    '<div class="mg-title">🕳️ Лунки тем</div>' +
    '<div class="mg-stat">🏆 <b>' + (rec || '—') + '</b></div></div>' +
    '<div class="mg-note">В центре — куча слов, а сверху — <b>лунки-темы</b>. Выбери слово и нажми на подходящую лунку ' +
    '(или наоборот: тему, затем слова). Верное слово падает в лунку, ошибка сбрасывает серию и показывает нужную тему. ' +
    'Выбери сложность и темы ниже — или оставь случайный выбор из всего словаря!</div>' +
    '<div class="th-setup">' +
    '<div class="th-setup-title">Сложность слов</div>' +
    '<div class="th-needs th-diffs" role="group" aria-label="Сложность слов">';
  for(i = 0; i < TH_DIFFS.length; i++){
    var df = TH_DIFFS[i];
    h += '<button class="th-need th-diff' + (df[0] === diff ? ' on' : '') + '" data-th-diff="' + df[0] + '">' + df[1] + '</button>';
  }
  h += '</div>' +
    '<div class="th-setup-title" style="margin-top:14px">Сколько слов в каждой теме?</div>' +
    '<div class="th-needs" role="group" aria-label="Слов на тему">';
  for(i = 0; i < TH_NEED_OPTS.length; i++){
    var n = TH_NEED_OPTS[i];
    h += '<button class="th-need' + (n === need ? ' on' : '') + '" data-th-need="' + n + '">' + n + '</button>';
  }
  h += '</div>' +
    '<div class="th-setup-title" style="margin-top:14px">Темы для тренировки <span class="th-tp-hint">(выбери до ' + TH_HOLES + ' — или оставь случайный выбор)</span></div>' +
    '<div class="th-tp-top"><span class="th-tp-cnt" id="thTpCnt">Выбрано: ' + valid.length + ' из ' + TH_HOLES + '</span>' +
    '<button class="th-tp-clear" data-th-clear="1">🎲 Случайные темы</button></div>' +
    '<div class="th-tp-list" id="thTpList">';
  if(sorted.length){
    for(i = 0; i < sorted.length; i++){
      var c = sorted[i];
      h += '<button class="th-tp-chip' + (sel[c.id] ? ' on' : '') + '" data-th-pick="' + c.id + '">' +
        c.emoji + ' ' + esc(c.name) + ' <i>' + c.words.length + '</i></button>';
    }
  }else{
    h += '<div class="th-tp-empty">Для этой сложности и числа слов подходящих тем нет — выбери другую сложность или меньше слов.</div>';
  }
  h += '</div>' +
    '<div class="th-setup-info" id="thSetupInfo" style="margin-top:10px">' + thSetupInfoHtml(need, diff, valid) + '</div>' +
    '<button class="btn know th-start" data-th="start"' + (sorted.length ? '' : ' disabled') + '>▶ Начать партию</button></div>';
  body.innerHTML = h;
}
function thToast(text, cls){
  var el = document.getElementById('thToast');
  if(!el) return;
  el.textContent = text || '';
  el.className = 'th-toast' + (text ? ' show' : '') + (cls ? ' ' + cls : '');
}
function startHoles(){
  stopHoles();
  var body = document.getElementById('holesBody');
  if(!body) return;
  var need = thNeed(), diff = thDiff();
  var holes = thPickTopics(need, diff, thPickedTopics());
  if(!holes.length){
    body.innerHTML =
      '<div class="mg-head"><button class="icon-btn" data-go="scr-games">←</button>' +
      '<div class="mg-title">🕳️ Лунки тем</div></div>' +
      '<div class="mg-note">Не удалось подобрать темы для выбранной сложности и числа слов. Попробуй меньше слов на тему, другую сложность или сбрось выбор тем.</div>' +
      '<button class="btn know th-start" data-th="setup">⚙ Настройки</button>';
    return;
  }
  var pile = [], i, j, id = 0, total = 0;
  for(i = 0; i < holes.length; i++){
    for(j = 0; j < holes[i].picked.length; j++){
      pile.push({id:id++, w:holes[i].picked[j], hole:i, done:false});
      total++;
    }
    delete holes[i].picked;
  }
  pile = shuffle(pile);
  H = {holes:holes, pile:pile, sel:null, selHole:-1, ok:0, bad:0, score:0, combo:0, maxCombo:0,
       moved:0, total:total, need:need, over:false, dragId:null};
  body.innerHTML =
    '<div class="mg-head"><button class="icon-btn" data-go="scr-games">←</button>' +
    '<div class="mg-title">🕳️ Лунки тем</div>' +
    '<button class="th-gear" data-th="setup" title="Изменить сложность, число слов и темы">⚙ ' + need + ' ' + thWordsLabel(need) + (diff !== 'all' ? ' · ' + thDiffLabel(diff) : '') + '</button></div>' +
    '<div class="th-status"><span>⭐ <b id="thScore">0</b></span>' +
      '<span>✅ <b id="thDone">0</b>/' + total + '</span>' +
      '<span class="th-combo" id="thCombo"></span></div>' +
    '<div class="th-sel" id="thSel"></div>' +
    '<div class="th-toast" id="thToast"></div>' +
    '<div class="th-board" id="thBoard"></div>' +
    '<div id="thPile"></div>' +
    '<div class="mg-fin" id="thFin" style="display:none"></div>';
  thPaint();
  thToast('Выбери слово и нажми на его тему — или наоборот.', '');
}
function stopHoles(){
  if(H) H.over = true;
  H = null;
}
function thPaint(){
  if(!H) return;
  var board = document.getElementById('thBoard'), pileBox = document.getElementById('thPile');
  if(!board || !pileBox) return;
  var holesH = '', pileH = '', i, k;
  for(i = 0; i < H.holes.length; i++){
    var h = H.holes[i], ws = '';
    for(k = 0; k < h.words.length; k++) ws += '<span class="th-in">' + esc(wChars(h.words[k])) + '</span>';
    holesH += '<button class="th-hole th-c' + (i % 6) +
      (h.done ? ' th-done' : '') + (H.selHole === i ? ' th-selhole' : '') +
      '" data-th-hole="' + i + '">' +
      '<span class="th-hole-top"><span class="th-hole-emoji">' + h.emoji + '</span>' +
      '<span class="th-hole-cnt">' + h.words.length + '/' + h.need + (h.done ? ' ✓' : '') + '</span></span>' +
      '<span class="th-hole-name">' + esc(h.name) + '</span>' +
      (h.words.length ? '<span class="th-hole-words">' + ws + '</span>' : '') +
      '</button>';
  }
  board.innerHTML = holesH;
  var leftN = 0;
  for(i = 0; i < H.pile.length; i++){
    var p = H.pile[i];
    if(p.done) continue;
    leftN++;
    var s = wChars(p.w);
    pileH += '<button class="th-word' + (H.sel === p.id ? ' th-sel' : '') +
      '" draggable="true" data-th-word="' + p.id + '">' +
      '<span class="th-word-main' + (s.length >= 4 ? ' th-w4' : '') + '">' + esc(s) + '</span>' +
      '<span class="th-word-rom">' + esc(p.w.p || '') + '</span>' +
      '<span class="th-word-ru">' + esc(p.w.r) + '</span></button>';
  }
  if(!leftN) pileH = '<div class="th-empty">Все слова разложены! 🎉</div>';
  var oldScr = pileBox.querySelector('.th-pile'), keepTop = oldScr ? oldScr.scrollTop : 0;
  pileBox.innerHTML = '<div class="th-pile">' + pileH + '</div>';
  var newScr = pileBox.querySelector('.th-pile');
  if(newScr) newScr.scrollTop = keepTop;
  var sc = document.getElementById('thScore'), dn = document.getElementById('thDone'), sl = document.getElementById('thSel'),
      cb = document.getElementById('thCombo');
  if(sc) sc.textContent = H.score;
  if(dn) dn.textContent = H.moved;
  if(cb) cb.textContent = H.combo > 1 ? ('🔥 серия ×' + H.combo) : '';
  if(sl){
    var cur = H.sel !== null ? thPileItem(H.sel) : null;
    if(cur) sl.innerHTML = 'Выбрано: <b>' + esc(wChars(cur.w)) + '</b> ' + esc(cur.w.p || '') + ' — ' + esc(cur.w.r) + '. Нажми на лунку-тему.';
    else if(H.selHole >= 0) sl.innerHTML = 'Тема выбрана: <b>' + H.holes[H.selHole].emoji + ' ' + esc(H.holes[H.selHole].name) + '</b>. Теперь нажми на слово.';
    else sl.textContent = 'Выбери слово и нажми на его тему — или наоборот.';
  }
}
function thClickWord(id){
  if(!H || H.over) return;
  var p = thPileItem(id);
  if(!p || p.done) return;
  if(H.selHole >= 0){ thTry(p, H.selHole); return; }
  H.sel = (H.sel === id ? null : id);
  blip(true);
  A.speak(wChars(p.w), 'cn');
  thPaint();
}
function thClickHole(hi){
  if(!H || H.over) return;
  var h = H.holes[hi];
  if(!h || h.done) return;
  if(H.sel !== null){
    var p = thPileItem(H.sel);
    if(p && !p.done){ thTry(p, hi); return; }
    H.sel = null;
  }
  H.selHole = (H.selHole === hi ? -1 : hi);
  blip(true);
  thPaint();
}
function thTry(p, hi){
  if(!H || H.over || !p || p.done) return;
  var h = H.holes[hi];
  if(!h || h.done) return;
  if(p.hole === hi){
    p.done = true; H.ok++; H.moved++; H.combo++;
    if(H.combo > H.maxCombo) H.maxCombo = H.combo;
    H.score += 10 + (H.combo - 1) * 2;
    h.words.push(p.w);
    if(h.words.length >= h.need) h.done = true;
    H.sel = null; H.selHole = -1;
    blip(true);
    A.speak(wChars(p.w), 'cn', 'auto');
    learnHit('cn', p.w, 'holes', true);
    var msg = '✓ ' + wChars(p.w) + ' (' + p.w.r + ') → ' + h.emoji + ' ' + h.name +
      (H.combo > 1 ? ' · серия ×' + H.combo : '');
    thPaint();
    thToast(msg, 'ok');
    if(H.moved >= H.total) thWin();
  }else{
    H.bad++; H.combo = 0;
    H.score = Math.max(0, H.score - 5);
    markWeak('cn:' + p.w.h, wChars(p.w) + ' ' + (p.w.p || '') + ' — ' + p.w.r, 'holes');
    learnHit('cn', p.w, 'holes', false);
    blip(false);
    H.sel = null; H.selHole = -1;
    thPaint();
    thToast('✗ «' + wChars(p.w) + '» (' + p.w.r + ') — это не «' + h.name + '», а «' + H.holes[p.hole].name + '»', 'bad');
    var he = document.querySelector('#holesBody [data-th-hole="' + hi + '"]');
    if(he){ he.classList.add('th-bad'); setTimeout(function(){ if(he) he.classList.remove('th-bad'); }, 380); }
  }
}
function thWin(){
  if(!H || H.over) return;
  H.over = true;
  var rec = saveRec('holes', H.score, 'max');
  addAward('holes', 1);
  gsAdd('holes', H.ok, H.bad, {best: rec.best});
  var acc = H.ok + H.bad ? Math.round(H.ok / (H.ok + H.bad) * 100) : 100;
  var st = loadState();
  var weak = weakTop(st, 4);
  var weakTxt = weak.length ? '<div class="mg-weak">🧠 Слабые места: ' + weak.map(function(x){ return esc(x.label) + ' ×' + x.n; }).join(' · ') + '</div>' : '';
  var fin = document.getElementById('thFin');
  if(fin){
    fin.style.display = 'block';
    fin.innerHTML = '<h3>🕳️ Все слова по лункам!</h3>' +
      '<img class="pz-fin-img" alt="награда" src="data:image/svg+xml;utf8,' + encodeURIComponent(awardSVG(awards(st, 'holes') - 1)) + '">' +
      '<p>Очки: <b>' + H.score + '</b> · слов разложено: <b>' + H.ok + '</b> · точность: <b>' + acc + '%</b><br>' +
      'Лучшая серия: <b>×' + H.maxCombo + '</b> · ошибок: <b>' + H.bad + '</b>' +
      '<br>🏆 Рекорд: <b>' + rec.best + '</b>' + (rec.isRec ? ' — новый!' : '') +
      '<br>🎁 +1 награда (всего: ' + awards(st, 'holes') + ')</p>' + weakTxt +
      '<div class="row2"><button class="btn know" data-th="again">Ещё партия</button>' +
      '<button class="btn" data-go="scr-games">В меню</button></div>';
  }
  fanfare();
}

/* ================= СЕТКА ИЕРОГЛИФОВ (CN) ================= */
/* Сверху — русское слово, под ним сетка 10×10 с иероглифами.
   Нужно найти все иероглифы слова (в любом порядке): слоты собирают слово сами.
   Ошибка отнимает жизнь; после ошибки подсказка показывает пиньинь оставшихся слогов. */
var FG_TOTAL = 10, FG_LIVES = 3, FG_SIZE = 10;
var fgWordCache = null, fgCharCache = null;
function fgWordPool(){
  if(fgWordCache) return fgWordCache;
  var p = [], seen = {}, out = [], i;
  try{ p = A.pools(4).cum; }catch(e){ p = []; }
  for(i = 0; i < p.length; i++){
    var w = p[i];
    if(!w || !w.h || !w.p || !w.r) continue;
    var s = wChars(w), r = String(w.r).trim();
    if(!/^[\u4e00-\u9fff]{2,4}$/.test(s)) continue;
    if(!r || r.length > 28 || /[\/()（）0-9a-zA-Z\n]/.test(r)) continue;
    if(seen[s]) continue;
    seen[s] = 1;
    out.push(w);
  }
  return (fgWordCache = out);
}
function fgCharPool(){
  if(fgCharCache) return fgCharCache;
  var p = [], seen = {}, out = [], i, k;
  try{ p = A.pools(4).cum; }catch(e){ p = []; }
  for(i = 0; i < p.length; i++){
    var w = p[i];
    if(!w || !w.h) continue;
    var s = wChars(w);
    if(!/^[\u4e00-\u9fff]{1,4}$/.test(s)) continue;
    for(k = 0; k < s.length; k++){
      var ch = s.charAt(k);
      if(!seen[ch]){ seen[ch] = 1; out.push(ch); }
    }
  }
  return (fgCharCache = out);
}
function fgDecoys(exclude, n){
  var all = fgCharPool(), pool = [], out = [], i;
  for(i = 0; i < all.length; i++){ if(!exclude[all[i]]) pool.push(all[i]); }
  if(!pool.length) pool = ['人', '大', '小', '山', '水', '火', '日', '月'];
  out = shuffle(pool).slice(0, n);
  while(out.length < n) out.push(pool[Math.floor(Math.random() * pool.length)]);
  return out;
}
/* карта «иероглиф → пиньинь» для клеток сетки: по словам HSK 1–4 (1–2 иероглифа) + ручные добавки */
var fgPinCache = null;
var FG_PIN_FIX = {'矿':'kuàng', '泉':'quán', '幼':'yòu', '亚':'yà', '谓':'wèi', '币':'bì'};
function fgPinMap(){
  if(fgPinCache) return fgPinCache;
  var p = [], cnt = {}, i, ch, k;
  try{ p = A.pools(4).cum; }catch(e){ p = []; }
  function add(c, py){
    py = String(py || '').trim();
    if(!/^[\u4e00-\u9fff]$/.test(c) || !py) return;
    var norm = pyNorm(py);
    if(!PY_SYL_SET[norm]) return;
    var m = cnt[c] || (cnt[c] = {});
    m[py] = (m[py] || 0) + 1;
  }
  for(i = 0; i < p.length; i++){
    var w = p[i];
    if(!w || !w.h || !w.p) continue;
    var s = wChars(w), py = String(w.p).trim();
    if(s.length === 1){ add(s, py); }
    else if(s.length === 2){
      var sy = pinSplit(py, s);
      if(sy && sy[0] && sy[1]){ add(s.charAt(0), sy[0]); add(s.charAt(1), sy[1]); }
    }
  }
  var map = {};
  for(ch in cnt){
    if(!cnt.hasOwnProperty(ch)) continue;
    var best = '', bn = -1, m2 = cnt[ch];
    for(k in m2){
      if(m2.hasOwnProperty(k) && (m2[k] > bn || (m2[k] === bn && (k.length < best.length || (k.length === best.length && k < best))))){ best = k; bn = m2[k]; }
    }
    if(best) map[ch] = best;
  }
  for(k in FG_PIN_FIX){ if(FG_PIN_FIX.hasOwnProperty(k)) map[k] = FG_PIN_FIX[k]; }
  fgPinCache = map;
  return map;
}
/* один слог пиньиня (без пробелов/апострофов) → ровно n слогов; chars — иероглифы для подсказки чтения */
function pySegToken(raw, n, chars, hint){
  if(n <= 0) return raw ? null : [];
  var s = String(raw || ''), len = s.length;
  if(!len) return null;
  var best = [], i, c, cut;
  for(i = 0; i <= len; i++){ best.push([]); for(c = 0; c <= n; c++) best[i].push(null); }
  best[0][0] = {score:0, parts:[]};
  for(c = 1; c <= n; c++){
    var hc = (chars && chars[c - 1]) || '';
    var hp = (hint && hc && hint[hc]) || '';
    for(i = 1; i <= len; i++){
      for(cut = Math.max(0, i - 6); cut < i; cut++){
        var prev = best[cut][c - 1];
        if(!prev) continue;
        var syl = s.slice(cut, i), norm = pyNorm(syl);
        if(!PY_SYL_SET[norm]) continue;
        var tn = pyTones(syl), sc = prev.score;
        if(tn === 1) sc += 12; else if(tn === 0) sc -= 2; else sc -= 40;
        if(norm === 'm' || norm === 'n' || norm === 'ng' || norm === 'hm' || norm === 'hng' || norm === 'ê') sc -= 60;
        if(norm.length === 1) sc -= 15;
        if(hp){ sc += (syl.toLowerCase() === hp.toLowerCase()) ? 26 : -8; }
        if(!best[i][c] || sc > best[i][c].score) best[i][c] = {score:sc, parts:prev.parts.concat([syl])};
      }
    }
  }
  return best[len][n] ? best[len][n].parts : null;
}
function pySegTokens(tokens, k, chars, hint){
  if(tokens.length > k) return null;
  function rec(ti, left, off){
    if(ti === tokens.length) return left === 0 ? [] : null;
    var rem = tokens.length - ti - 1;
    for(var cnt = 1; cnt <= left - rem; cnt++){
      var parts = pySegToken(tokens[ti], cnt, chars.slice(off, off + cnt), hint);
      if(!parts) continue;
      var rest = rec(ti + 1, left - cnt, off + cnt);
      if(rest) return parts.concat(rest);
    }
    return null;
  }
  return rec(0, k, 0);
}
/* пиньинь слова по слогам (для подсказок и клеток сетки) */
function fgSyls(w){
  var s = wChars(w), p = String(w.p || '').trim(), ch = s.split(''), k = ch.length;
  if(!p) return null;
  if(PY_FIX[s]) return PY_FIX[s].slice();
  if(k === 1) return [p];
  var hint = fgPinMap();
  // убираем варианты в скобках (有些 yǒu(yī)xiē) и дефисы (中小学 zhōng-xiǎoxué)
  var pc = p.replace(/[（(][^）)]*[）)]/g, '').replace(/[-–—]/g, ' ').trim();
  var tokens = pc.replace(/’/g, "'").split(/[\s']+/).filter(Boolean);
  if(!tokens.length) return null;
  // эрхуа: 一会儿 yīhuìr, 女孩儿 nǚháir — «r» относится к предыдущему слогу, у 儿 своего слога нет
  if(k >= 2 && ch[k - 1] === '儿' && tokens.length <= k - 1){
    var lastT = tokens[tokens.length - 1];
    if(/r$/i.test(lastT) && lastT.length > 2){
      var t2 = tokens.slice(0, tokens.length - 1).concat([lastT.slice(0, -1)]);
      var er = pySegTokens(t2, k - 1, ch.slice(0, k - 1), hint);
      if(er && er.length === k - 1){
        er[er.length - 1] = er[er.length - 1] + 'r';
        er.push('');
        return er;
      }
    }
  }
  var res = pySegTokens(tokens, k, ch, hint);
  if(res && res.length === k) return res;
  // запасной вариант: только пробелы/апострофы как границы слогов
  if(tokens.length === k) return tokens;
  return null;
}
function fgPickWord(used){
  var pool = fgWordPool(), guard = 0, w = null;
  if(!pool.length) return null;
  var act = learnActiveWords('cn', pool).filter(function(x){ return !used[x.h]; });
  if(act.length) return act[Math.floor(Math.random() * act.length)];
  do { w = pool[Math.floor(Math.random() * pool.length)]; guard++; } while(used[w.h] && guard < 250);
  return used[w.h] ? null : w;
}
function startGrid(){
  stopGrid();
  var body = document.getElementById('gridBody');
  if(!body) return;
  var pool = fgWordPool();
  if(pool.length < 2){
    body.innerHTML = '<div class="mg-note">Недостаточно слов для этой игры.</div>';
    return;
  }
  var total = Math.min(FG_TOTAL, pool.length);
  FG = {total:total, solved:0, lives:FG_LIVES, maxLives:FG_LIVES, score:0, ok:0, bad:0,
        clean:0, used:{}, over:false, lock:true, w:null};
  body.innerHTML =
    '<div class="mg-head"><button class="icon-btn" data-go="scr-games">←</button>' +
    '<div class="mg-title">🔎 Сетка иероглифов</div></div>' +
    '<div class="fg-stat"><span>Слово <b id="fgProg">1</b>/' + total + '</span>' +
      '<span>⭐ <b id="fgScore">0</b></span>' +
      '<span class="fg-hearts" id="fgLives">' + livesTxt(FG_LIVES, FG_LIVES) + '</span></div>' +
    '<div class="fg-wrap">' +
      '<div class="fg-prompt" id="fgPrompt"><div class="fg-q" id="fgQ"></div>' +
        '<div class="fg-slots" id="fgSlots"></div></div>' +
      '<div class="fg-gridbox"><div class="fg-grid" id="fgGrid"></div></div>' +
      '<div class="fg-toast" id="fgToast">Найди все иероглифы слова — порядок не важен!</div>' +
    '</div>' +
    '<div class="mg-fin" id="fgFin" style="display:none"></div>';
  fgNewWord();
}
function stopGrid(){
  if(FG){ FG.over = true; FG.lock = true; }
  FG = null;
}
function fgUpdateStat(){
  if(!FG) return;
  var pr = document.getElementById('fgProg'), sc = document.getElementById('fgScore'), lv = document.getElementById('fgLives');
  if(pr) pr.textContent = Math.min(FG.total, FG.solved + (FG.over ? 0 : 1));
  if(sc) sc.textContent = FG.score;
  if(lv){
    lv.textContent = livesTxt(FG.lives, FG.maxLives);
    lv.className = 'fg-hearts' + (FG.lives <= 1 ? ' fg-low' : '');
  }
}
function fgToast(text, cls){
  var el = document.getElementById('fgToast');
  if(!el) return;
  el.textContent = text || '';
  el.className = 'fg-toast' + (cls ? ' ' + cls : '');
}
function fgSlotsHtml(){
  if(!FG || !FG.w) return '';
  var ch = FG.chars, syl = FG.syls, h = '';
  for(var i = 0; i < ch.length; i++){
    var ok = FG.found[i];
    h += '<span class="fg-slot' + (ok ? ' fg-on' : '') + '">' +
      '<b>' + (ok ? esc(ch[i]) : '?') + '</b>' +
      ((ok && syl && syl[i]) ? '<i>' + esc(syl[i]) + '</i>' : '') +
      '</span>';
  }
  return h;
}
function fgPaintSlots(){
  var el = document.getElementById('fgSlots');
  if(el) el.innerHTML = fgSlotsHtml();
}
function fgNewWord(){
  if(!FG || FG.over) return;
  if(FG.solved >= FG.total){ fgFinish(true); return; }
  var g = FG, w = fgPickWord(g.used);
  if(!w){ fgFinish(true); return; }
  g.used[w.h] = 1;
  g.w = w;
  g.chars = wChars(w).split('');
  g.syls = fgSyls(w);
  g.found = [];
  g.wordErr = 0;
  g.cellTarget = {};
  g.lock = true;
  var i, c, target = {}, cells = [], N = FG_SIZE * FG_SIZE;
  for(i = 0; i < g.chars.length; i++){ g.found.push(false); target[g.chars[i]] = 1; }
  for(c = 0; c < N; c++) cells.push(null);
  var idxs = [];
  for(c = 0; c < N; c++) idxs.push(c);
  var pos = shuffle(idxs).slice(0, g.chars.length);
  for(i = 0; i < g.chars.length; i++){
    cells[pos[i]] = g.chars[i];
    g.cellTarget[pos[i]] = i;
  }
  var dec = fgDecoys(target, N - g.chars.length), di = 0;
  for(c = 0; c < N; c++){ if(cells[c] === null) cells[c] = dec[di++]; }
  g.cells = cells;
  var q = document.getElementById('fgQ'), slots = document.getElementById('fgSlots'), grid = document.getElementById('fgGrid');
  var pr = document.getElementById('fgPrompt');
  if(pr) pr.className = 'fg-prompt';
  if(q) q.textContent = w.r;
  if(slots) slots.innerHTML = fgSlotsHtml();
  var pmap = fgPinMap(), gh = '';
  g.pins = [];
  for(c = 0; c < N; c++){
    var pin = '';
    if(g.cellTarget[c] !== undefined && g.syls && g.syls[g.cellTarget[c]]) pin = g.syls[g.cellTarget[c]];
    if(!pin) pin = pmap[cells[c]] || '';
    g.pins.push(pin);
    gh += '<button class="fg-cell" data-fg-cell="' + c + '" aria-label="' + esc(cells[c] + (pin ? ', ' + pin : '')) + '">' +
      '<b class="fg-hz">' + esc(cells[c]) + '</b>' +
      (pin ? '<i class="fg-py' + (pin.length >= 6 ? ' fg-long' : '') + '">' + esc(pin) + '</i>' : '') + '</button>';
  }
  if(grid) grid.innerHTML = gh;
  fgToast('Найди все иероглифы слова «' + w.r + '» — порядок не важен.', '');
  fgUpdateStat();
  g.lock = false;
}
function fgHintText(){
  if(!FG || !FG.w) return '';
  var miss = [], syl = FG.syls, i;
  for(i = 0; i < FG.chars.length; i++){ if(!FG.found[i]) miss.push(syl && syl[i] ? '«' + syl[i] + '»' : '?'); }
  if(syl && miss.length && miss.indexOf('?') < 0) return '💡 Подсказка: осталось найти ' + miss.join(' ');
  return '💡 Подсказка: в слове осталось иероглифов: ' + miss.length;
}
function fgClickCell(idx, btn){
  if(!FG || FG.over || FG.lock || !FG.w || !btn || btn.classList.contains('fg-found')) return;
  var g = FG, pos = g.cellTarget[idx];
  if(pos !== undefined && !g.found[pos]){
    g.found[pos] = true;
    g.ok++;
    g.score += 10;
    btn.classList.add('fg-found');
    fgPaintSlots();
    blip(true);
    var done = true, left = 0;
    for(var i = 0; i < g.found.length; i++){
      if(!g.found[i]){ done = false; left++; }
    }
    if(done){ fgWordDone(); return; }
    fgToast('✓ +10 · осталось иероглифов: ' + left, 'ok');
    fgUpdateStat();
  }else{
    g.bad++;
    g.lives--;
    g.wordErr++;
    markWeak('cn:' + g.w.h, wChars(g.w) + ' ' + (g.w.p || '') + ' — ' + g.w.r, 'grid');
    blip(false);
    btn.classList.add('fg-bad');
    (function(b){ setTimeout(function(){ if(b) b.classList.remove('fg-bad'); }, 360); })(btn);
    fgUpdateStat();
    if(g.lives <= 0){
      g.lock = true;
      fgToast('✗ Этот иероглиф не входит в слово «' + g.w.r + '». Жизни закончились…', 'bad');
      setTimeout(function(){ if(FG === g && !g.over) fgFinish(false); }, 450);
    }else{
      fgToast('✗ Не та буква. ' + fgHintText(), 'bad');
    }
  }
}
function fgWordDone(){
  if(!FG || FG.over) return;
  var g = FG;
  g.lock = true;
  g.solved++;
  if(!g.wordErr){ g.score += 15; g.clean++; }
  learnHit('cn', g.w, 'grid', !g.wordErr);
  fgPaintSlots();
  fgUpdateStat();
  var pr = document.getElementById('fgPrompt');
  if(pr) pr.className = 'fg-prompt fg-solved';
  blip(true);
  fgToast('✓ ' + wChars(g.w) + ' (' + (g.w.p || '') + ') — ' + g.w.r + (g.wordErr ? '' : ' · без ошибок +15!'), 'ok');
  A.speak(wChars(g.w), 'cn', 'auto');
  setTimeout(function(){
    if(FG !== g || g.over) return;
    if(g.solved >= g.total) fgFinish(true);
    else fgNewWord();
  }, 950);
}
function fgFinish(win){
  if(!FG || FG.over) return;
  FG.over = true;
  FG.lock = true;
  var g = FG;
  var rec = saveRec('grid', g.score, 'max');
  if(win) addAward('grid', 1);
  gsAdd('grid', g.ok, g.bad, {best: rec.best});
  var st = loadState();
  var weak = weakTop(st, 4);
  var weakTxt = weak.length ? '<div class="mg-weak">🧠 Слабые места: ' + weak.map(function(x){ return esc(x.label) + ' ×' + x.n; }).join(' · ') + '</div>' : '';
  var fin = document.getElementById('fgFin');
  fgUpdateStat();
  if(fin){
    fin.style.display = 'block';
    fin.innerHTML = '<h3>' + (win ? '🎉 Все слова найдены!' : '💔 Жизни закончились') + '</h3>' +
      (win ? '<img class="pz-fin-img" alt="награда" src="data:image/svg+xml;utf8,' + encodeURIComponent(awardSVG(awards(st, 'grid') - 1)) + '">' : '') +
      '<p>Очки: <b>' + g.score + '</b> · слов найдено: <b>' + g.solved + '</b>/' + g.total +
      ' · без ошибок: <b>' + g.clean + '</b> · ошибок: <b>' + g.bad + '</b><br>' +
      (win ? '🎁 +1 награда (всего: ' + awards(st, 'grid') + ')' :
             'Найди все ' + g.total + ' слов без потери жизней — получишь награду!') +
      '<br>🏆 Рекорд: <b>' + rec.best + '</b>' + (rec.isRec ? ' — новый!' : '') + '</p>' + weakTxt +
      '<div class="row2"><button class="btn know" data-fg="again">Ещё партия</button>' +
      '<button class="btn" data-go="scr-games">В меню</button></div>';
  }
  fanfare();
}

/* ---------------- статистика мини-игр (для экрана «Статистика») ---------------- */
function statSub(base, key, gs){
  var g = gs && gs[key];
  if(!g || !g.plays) return base + ' · пока не играли';
  var t = (g.ok || 0) + (g.bad || 0);
  return base + ' · партий ' + g.plays + (t ? ' · точность ' + accPct(g) + '%' : '');
}
window.INWORDS_GAMES = {
  /* возвращает строки: {ico, name, val, sub} */
  stats: function(){
    var st = loadState(), rows = [], lv, gs = st.gs || {};
    rows.push({ico:'🔤', name:'Пазлы-алфавиты · Хирагана (JP)', val:awards(st,'hira'), sub:statSub('🎁 наград', 'hira', gs)});
    rows.push({ico:'🔤', name:'Пазлы-алфавиты · Катакана (JP)', val:awards(st,'kata'), sub:statSub('🎁 наград', 'kata', gs)});
    rows.push({ico:'🔤', name:'Пазлы-алфавиты · Хангыль (KR)',  val:awards(st,'hang'), sub:statSub('🎁 наград', 'hang', gs)});
    for(lv = 1; lv <= 6; lv++){
      rows.push({ico:'🧩', name:'Пазлы HSK ' + lv + ' (CN)', val:awards(st, 'hsk' + lv), sub:statSub('🎁 наград', 'hsk' + lv, gs)});
    }
    var rec = st.rec || {};
    rows.push({ico:'🏃', name:'Прыжки (JP/KR/CN)', val:rec.jump || 0,
               sub: statSub('м · рекорд высоты', 'jump', gs)});
    rows.push({ico:'🐍', name:'Змейка (CN)', val:rec.snake || 0,
               sub: statSub('слов · рекорд', 'snake', gs)});
    rows.push({ico:'🔗', name:'Сопоставление (CN)', val:rec.match || 0,
               sub: statSub('ходов на 6 пар · лучшее', 'match', gs)});
    rows.push({ico:'👕', name:'Одень героя (CN/JP/KR)', val:awards(st, 'dress'),
               sub: statSub('🎁 наград', 'dress', gs)});
    rows.push({ico:'🀄', name:'Маджонг-слова (CN)', val:rec.mah || 0,
               sub: statSub('очков · рекорд', 'mah', gs)});
    rows.push({ico:'🕳️', name:'Лунки тем (CN)', val:rec.holes || 0,
               sub: statSub('очков · рекорд', 'holes', gs)});
    rows.push({ico:'🔎', name:'Сетка иероглифов (CN)', val:rec.grid || 0,
               sub: statSub('очков · рекорд', 'grid', gs) + ' · 🎁 наград: ' + awards(st, 'grid')});
    var wk = weakTop(st, 3), wkAll = 0, wmap = st.weak || {};
    for(var wkKey in wmap){ if(wmap.hasOwnProperty(wkKey) && wmap[wkKey]) wkAll += (wmap[wkKey].n || 0); }
    rows.push({ico:'🧠', name:'Слабые слова и буквы (все игры)', val:wkAll,
               sub: wk.length ? ('чаще всего ошибки: ' + wk.map(function(x){ return x.label + ' ×' + x.n; }).join(' · ')) : 'ошибок пока нет'});
    rows.push({ico:'🎮', name:'Партий в игровом зале всего', val:st.parties || 0, sub:'сыграно партий'});
    return rows;
  },
  /* «Выученные слова»: 20 верных подряд в каждом режиме/мини-игре */
  learnHit: learnHit,
  learnInfo: learnInfo,
  learnStats: learnStats,
  learnReset: learnReset,
  learnReq: learnReq
};

/* ---------------- события ---------------- */
document.addEventListener('click', function(e){
  var t = e.target;
  if(!t.closest) return;

  var gz = t.closest('[data-gz]');
  if(gz){
    var v = gz.getAttribute('data-gz');
    if(v === 'alphabet'){
      renderAlphabetMenu();
      A.show('scr-alphabet');
    }else if(v === 'hskpz'){
      renderHskPzMenu();
      A.show('scr-hskpz');
    }else if(v === 'jump'){
      startJump();
      A.show('scr-jump');
    }else if(v === 'snake'){
      startSnake();
      A.show('scr-snake');
    }else if(v === 'match'){
      startMatch();
      A.show('scr-match');
    }else if(v === 'dress'){
      startDress(0);
      A.show('scr-dress');
    }else if(v === 'mah'){
      startMah();
      A.show('scr-mah');
    }else if(v === 'holes'){
      openHoles();
      A.show('scr-holes');
    }else if(v === 'grid'){
      startGrid();
      A.show('scr-grid');
    }
    return;
  }
  // аудио-вопрос в прыжках: клик по полю повторяет озвучку
  if(t.closest('#jzCv')){
    if(J && J.q && J.q.audio) A.speak(J.q.audio, 'cn');
    return;
  }
  var hlv = t.closest('[data-hsklv]');
  if(hlv){
    startHskPuzzle(hlv.getAttribute('data-hsklv'));
    A.show('scr-puzzle');
    return;
  }
  var al = t.closest('[data-alpha]');
  if(al){
    startPuzzle(al.getAttribute('data-alpha'));
    A.show('scr-puzzle');
    return;
  }
  var pz = t.closest('[data-pz]');
  if(pz){
    var w = pz.getAttribute('data-pz');
    if(w === 'exit' || w === 'menu'){
      if(w === 'menu'){ renderGamesMenu(); A.show('scr-games'); }
      else if(P && P.mode === 'hsk'){ renderHskPzMenu(); A.show('scr-hskpz'); }
      else { renderAlphabetMenu(); A.show('scr-alphabet'); }
    }else if(w === 'again'){
      if(P){ if(P.mode === 'hsk') startHskPuzzle(P.lv); else startPuzzle(P.key); }
    }else if(w === 'speak'){
      if(P && P.q && P.q.audio) A.speak(P.q.audio, 'cn');
    }else if(w === 'say'){
      if(P && P.q && P.q.say) A.speak(P.q.say, P.q.sayLang || 'ja');
    }
    return;
  }
  var opt = t.closest('.pz-opt');
  if(opt && P && !P.done){
    answerPuzzle(+opt.getAttribute('data-opt'), opt);
    return;
  }
  // кнопки «Ещё раз» новых игр
  var jb = t.closest('[data-jz]');
  if(jb){ if(jb.getAttribute('data-jz') === 'again') startJump(); return; }
  var sb = t.closest('[data-sn]');
  if(sb){ if(sb.getAttribute('data-sn') === 'again') startSnake(); return; }
  var mb = t.closest('[data-mt]');
  if(mb){ if(mb.getAttribute('data-mt') === 'again') startMatch(); return; }
  var ml = t.closest('[data-mt-l]');
  if(ml){ mtClickL(+ml.getAttribute('data-mt-l')); return; }
  var mr = t.closest('[data-mt-r]');
  if(mr){ mtClickR(+mr.getAttribute('data-mt-r')); return; }
  // «Одень героя»
  var dl = t.closest('[data-dr-lang]');
  if(dl){
    if(DR){
      DR.lang = dl.getAttribute('data-dr-lang');
      var stl = loadState(); stl.drLang = DR.lang; saveState(stl);
      var lbs = document.querySelectorAll('#dressBody [data-dr-lang]');
      for(var li = 0; li < lbs.length; li++){
        lbs[li].className = lbs[li].getAttribute('data-dr-lang') === DR.lang ? 'on' : '';
      }
      if(DR.sel) drSay(DR.sel);
      drPaint();
    }
    return;
  }
  var dwb = t.closest('[data-dr-word]');
  if(dwb){ drClickWord(dwb.getAttribute('data-dr-word')); return; }
  var dsb = t.closest('[data-dr-slot]');
  if(dsb){ drClickSlot(+dsb.getAttribute('data-dr-slot')); return; }
  var dbb = t.closest('[data-dr]');
  if(dbb){
    if(!DR) return;
    var act = dbb.getAttribute('data-dr');
    if(act === 'again'){ drNewRound(); }
    else if(act === 'next'){ startDress((DR.scene + 1) % SCENES.length); }
    return;
  }
  // «Маджонг-слова»
  var mtile = t.closest('[data-mah-tile]');
  if(mtile){ mahClick(+mtile.getAttribute('data-mah-tile')); return; }
  var mhb = t.closest('[data-mah]');
  if(mhb){
    var mact = mhb.getAttribute('data-mah');
    if(mact === 'hint') mahHint();
    else if(mact === 'shuffle') mahShuffle(false);
    else if(mact === 'again') startMah();
    return;
  }
  // «Лунки тем»
  var thdf = t.closest('[data-th-diff]');
  if(thdf){ thSetDiff(thdf.getAttribute('data-th-diff')); openHoles(); return; }
  var thn = t.closest('[data-th-need]');
  if(thn){
    var needVal = +thn.getAttribute('data-th-need');
    if(TH_NEED_OPTS.indexOf(needVal) >= 0){ thSetNeed(needVal); openHoles(); }
    return;
  }
  var thp = t.closest('[data-th-pick]');
  if(thp){
    var pid = parseInt(thp.getAttribute('data-th-pick'), 10), arrT = thPickedTopics(), pix;
    if(isNaN(pid)) return;
    pix = arrT.indexOf(pid);
    if(pix >= 0) arrT.splice(pix, 1);
    else if(arrT.length >= TH_HOLES){
      thp.classList.add('th-tp-shake');
      setTimeout(function(){ thp.classList.remove('th-tp-shake'); }, 340);
      return;
    }
    else arrT.push(pid);
    thSetPickedTopics(arrT);
    thp.classList.toggle('on', pix < 0);
    var thCnt = document.getElementById('thTpCnt');
    if(thCnt) thCnt.textContent = 'Выбрано: ' + arrT.length + ' из ' + TH_HOLES;
    var thInf = document.getElementById('thSetupInfo');
    if(thInf) thInf.innerHTML = thSetupInfoHtml(thNeed(), thDiff(), arrT);
    return;
  }
  var thcl = t.closest('[data-th-clear]');
  if(thcl){ thSetPickedTopics([]); openHoles(); return; }
  var thw = t.closest('[data-th-word]');
  if(thw){ thClickWord(+thw.getAttribute('data-th-word')); return; }
  var thh = t.closest('[data-th-hole]');
  if(thh){ thClickHole(+thh.getAttribute('data-th-hole')); return; }
  var thb = t.closest('[data-th]');
  if(thb){
    var thAct = thb.getAttribute('data-th');
    if(thAct === 'again' || thAct === 'start') startHoles();
    else if(thAct === 'setup') openHoles();
    return;
  }
  // «Сетка иероглифов»
  var fgc = t.closest('[data-fg-cell]');
  if(fgc){ fgClickCell(+fgc.getAttribute('data-fg-cell'), fgc); return; }
  var fgb = t.closest('[data-fg]');
  if(fgb){ if(fgb.getAttribute('data-fg') === 'again') startGrid(); return; }
  // змейка: экранный D-pad (одно нажатие = один шаг)
  var sdb = t.closest('[data-sn-dir]');
  if(sdb){ snMove(sdb.getAttribute('data-sn-dir')); return; }
  // подсветка пунктов главного меню зала при входе
  if(t.closest && t.closest('[data-go="scr-games"]')){ renderGamesMenu(); }
});

/* ---- клавиатура новых игр ---- */
document.addEventListener('keydown', function(e){
  if(activeScr === 'scr-jump' && J && !J.over && !J.dying){
    var k = e.key;
    var left = (k === 'ArrowLeft' || k === 'a' || k === 'A' || k === 'ф' || k === 'Ф');
    var right = (k === 'ArrowRight' || k === 'd' || k === 'D' || k === 'в' || k === 'В');
    var up = (k === 'ArrowUp' || k === 'w' || k === 'W' || k === 'ц' || k === 'Ц' || k === ' ');
    if(left || right || up) e.preventDefault();
    if(left) J.keys.l = true;
    if(right) J.keys.r = true;
    if(up && !e.repeat && J.onGround){ J.vy = -14; J.onGround = false; }
    return;
  }
  if(activeScr === 'scr-snake' && S && !S.over){
    var k2 = e.key, sdir = null;
    if(k2 === 'ArrowUp' || k2 === 'w' || k2 === 'W' || k2 === 'ц' || k2 === 'Ц') sdir = 'u';
    else if(k2 === 'ArrowDown' || k2 === 's' || k2 === 'S' || k2 === 'ы' || k2 === 'Ы') sdir = 'd';
    else if(k2 === 'ArrowLeft' || k2 === 'a' || k2 === 'A' || k2 === 'ф' || k2 === 'Ф') sdir = 'l';
    else if(k2 === 'ArrowRight' || k2 === 'd' || k2 === 'D' || k2 === 'в' || k2 === 'В') sdir = 'r';
    if(sdir){
      e.preventDefault();
      // шаг только на свежее нажатие: автоповтор клавиши не двигает змейку
      if(!e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) snMove(sdir);
    }
  }
});
document.addEventListener('keyup', function(e){
  if(!J) return;
  var k = e.key;
  if(k === 'ArrowLeft' || k === 'a' || k === 'A' || k === 'ф' || k === 'Ф') J.keys.l = false;
  if(k === 'ArrowRight' || k === 'd' || k === 'D' || k === 'в' || k === 'В') J.keys.r = false;
});

/* ---- сенсорные кнопки прыжков ---- */
document.addEventListener('pointerdown', function(e){
  var b = e.target && e.target.closest && e.target.closest('[data-jz-key]');
  if(!b) return;
  e.preventDefault();
  var k = b.getAttribute('data-jz-key');
  if(J && !J.over && !J.dying && !J.pending){
    if(k === 'u'){ if(J.onGround){ J.vy = -14; J.onGround = false; } }
    else J.keys[k] = true;
  }
  if(k !== 'u'){
    var release = function(){ if(J) J.keys[k] = false; };
    b.addEventListener('pointerup', release, {once:true});
    b.addEventListener('pointercancel', release, {once:true});
    b.addEventListener('pointerleave', release, {once:true});
  }
}, {passive:false});

/* ---- перетаскивание слов в «Одень героя» и «Лунки тем» ---- */
document.addEventListener('dragstart', function(e){
  var w = e.target && e.target.closest && e.target.closest('[data-dr-word]');
  if(w && DR){
    DR.dragKey = w.getAttribute('data-dr-word');
    try{ e.dataTransfer.setData('text/plain', DR.dragKey); e.dataTransfer.effectAllowed = 'move'; }catch(err){}
    return;
  }
  var tw = e.target && e.target.closest && e.target.closest('[data-th-word]');
  if(tw && H && !H.over){
    H.dragId = +tw.getAttribute('data-th-word');
    try{ e.dataTransfer.setData('text/plain', 'th:' + H.dragId); e.dataTransfer.effectAllowed = 'move'; }catch(err){}
  }
});
document.addEventListener('dragover', function(e){
  if(H && !H.over){
    var hh = e.target && e.target.closest && e.target.closest('[data-th-hole]');
    if(hh && !hh.classList.contains('th-done')) e.preventDefault();
  }
  if(!DR) return;
  var s = e.target && e.target.closest && e.target.closest('[data-dr-slot]');
  if(s && !s.classList.contains('dr-filled')) e.preventDefault();
});
document.addEventListener('drop', function(e){
  if(H && !H.over){
    var th = e.target && e.target.closest && e.target.closest('[data-th-hole]');
    if(th){
      e.preventDefault();
      var tid = H.dragId;
      try{ var raw = e.dataTransfer.getData('text/plain') || ''; if(raw.indexOf('th:') === 0) tid = +raw.slice(3); }catch(err){}
      H.dragId = null;
      if(tid !== null && tid !== undefined && !isNaN(tid)){
        var tp = thPileItem(tid);
        if(tp) thTry(tp, +th.getAttribute('data-th-hole'));
      }
      return;
    }
  }
  if(!DR) return;
  var s = e.target && e.target.closest && e.target.closest('[data-dr-slot]');
  if(!s) return;
  e.preventDefault();
  var key = DR.dragKey;
  try{ key = e.dataTransfer.getData('text/plain') || key; }catch(err){}
  DR.dragKey = null;
  if(key && !DR.placed[+s.getAttribute('data-dr-slot')]) drTryPlace(+s.getAttribute('data-dr-slot'), key);
});

/* при первом показе экранов — отрисовка + остановка ушедших игр */
var origShow = A.show;
A.show = function(id){
  activeScr = id;
  if(id === 'scr-games') renderGamesMenu();
  if(id === 'scr-alphabet') renderAlphabetMenu();
  if(id === 'scr-hskpz') renderHskPzMenu();
  if(id !== 'scr-jump') stopJump();
  if(id !== 'scr-snake') stopSnake();
  if(id !== 'scr-match') stopMatch();
  if(id !== 'scr-dress') stopDress();
  if(id !== 'scr-mah') stopMah();
  if(id !== 'scr-holes') stopHoles();
  if(id !== 'scr-grid') stopGrid();
  if(id !== 'scr-puzzle' && P && !P.done) P = null;
  return origShow.apply(this, arguments);
};

})();
