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

/* ---------------- v22: уровни HSK 3.0 и «Счётные слова» ----------------
   Единый список сложностей для «Лунок тем», «Карточек-боссов»,
   «Аудирования-реакции», «Слово-дженги» и «Трио».
   HSK N — кумулятивно (HSK 1..N), HSK 7–9 — все уровни,
   «Счётные слова» — только 67 счётных слов. */
var HSK3_DATA = window.INWORDS_HSK3 || null;
var HSK_DIFFS = [
  {key:'h1',  name:'HSK 1',        label:'HSK 1',        sub:'только HSK 1', ico:'🟢'},
  {key:'h2',  name:'HSK 2',        label:'HSK 2',        sub:'HSK 1–2',      ico:'🟢'},
  {key:'h3',  name:'HSK 3',        label:'HSK 3',        sub:'HSK 1–3',      ico:'🟡'},
  {key:'h4',  name:'HSK 4',        label:'HSK 4',        sub:'HSK 1–4',      ico:'🟡'},
  {key:'h5',  name:'HSK 5',        label:'HSK 5',        sub:'HSK 1–5',      ico:'🟠'},
  {key:'h6',  name:'HSK 6',        label:'HSK 6',        sub:'HSK 1–6',      ico:'🔴'},
  {key:'h79', name:'HSK 7–9',      label:'HSK 7–9',      sub:'все уровни',   ico:'🟣'},
  {key:'cw',  name:'Счётные слова', label:'Счётные слова', sub:'только счётные слова', ico:'🔢'}
];
var HSK_DIFF_MAP = {};
(function(){ for(var i = 0; i < HSK_DIFFS.length; i++) HSK_DIFF_MAP[HSK_DIFFS[i].key] = HSK_DIFFS[i]; })();
/* старые сохранённые значения: 0/1/2 (Легко HSK 1–2 / Средне HSK 3–4 / Сложно HSK 5–6)
   и старые ключи «Лунок тем» → ближайший новый уровень */
var HSK_OLD_NUM = {0:'h2', 1:'h4', 2:'h6'};
var HSK_OLD_KEYS = {all:'h79', easy:'h2', mid:'h4', hard:'h6'};
function hskDiffKey(d){
  if(typeof d === 'string'){
    if(HSK_DIFF_MAP[d]) return d;
    if(HSK_OLD_KEYS[d]) return HSK_OLD_KEYS[d];
  }
  if(d === 0 || d === 1 || d === 2) return HSK_OLD_NUM[d];
  if(typeof d === 'string' && /^[0-7]$/.test(d)){
    var nn = +d;
    if(nn <= 2) return HSK_OLD_NUM[nn];
    return HSK_DIFFS[nn].key;
  }
  return 'h1';
}
function hskDiffInfo(d){ return HSK_DIFF_MAP[hskDiffKey(d)] || HSK_DIFFS[0]; }
function hskDiffIndex(d){
  var k = hskDiffKey(d);
  for(var i = 0; i < HSK_DIFFS.length; i++) if(HSK_DIFFS[i].key === k) return i;
  return 0;
}
var HSK_POOL_CACHE = {};
/* пул слов сложности: h1..h6 — кумулятивно, h79 — все, cw — только счётные слова */
function hskPool(diff){
  diff = hskDiffKey(diff);
  if(HSK_POOL_CACHE[diff]) return HSK_POOL_CACHE[diff];
  var raw = [], out = [], seen = {}, i, j, w;
  try{
    if(diff === 'cw'){
      raw = (HSK3_DATA && HSK3_DATA.classifiers) || [];
    }else if(HSK3_DATA && HSK3_DATA.levels){
      var lv = HSK3_DATA.levels, order = ['1','2','3','4','5','6','7-9'];
      var upto = diff === 'h79' ? 7 : parseInt(diff.charAt(1), 10);
      for(i = 0; i < upto; i++){
        var arr = lv[order[i]] || [];
        for(j = 0; j < arr.length; j++) raw.push(arr[j]);
      }
    }
  }catch(e){ raw = []; }
  if(!raw.length){
    // аварийный запас, если hsk3.js не загрузился
    var oldLv = (diff === 'h1' || diff === 'h2') ? 2 : ((diff === 'h3' || diff === 'h4') ? 4 : 6);
    try{ raw = A.pools(oldLv).cum; }catch(e2){ raw = []; }
  }
  for(i = 0; i < raw.length; i++){
    w = raw[i];
    if(!w || !w.h || !w.p || !w.r) continue;
    if(w.n != null && seen[w.n]) continue;
    if(w.n != null) seen[w.n] = 1;
    out.push(w);
  }
  return (HSK_POOL_CACHE[diff] = out);
}
/* быстрая проверка «слово из словаря входит в выбранный пул» (для «Лунок тем») */
var HSK_DIFF_NS = {};
function hskWordInDiff(w, diff){
  diff = hskDiffKey(diff);
  if(!w) return false;
  if(!HSK_DIFF_NS[diff]){
    var pool = hskPool(diff), m = {}, i;
    for(i = 0; i < pool.length; i++) m[pool[i].n] = 1;
    HSK_DIFF_NS[diff] = m;
  }
  return !!HSK_DIFF_NS[diff][w.n];
}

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
var LEARN_EXTRA_CN = ['jump','snake','gmatch','dress','mah','holes','grid','hskpz','dlg','det','ear','jenga','trio','boss'];
var LEARN_MODE_META = {
  cards:['🃏','Карточки'], quiz:['❓','Викторина'], sentence:['🔍','В предложении'],
  dictation:['🎧','Диктовка'], match:['🔗','Сопоставление'], amatch:['🔊','Аудио-викторина'],
  classifier:['🏷','Классификатор'], write:['✍️','Написание'], wordwork:['🧩','Со словом'],
  jump:['🏃','Прыжки'], snake:['🐍','Змейка'], gmatch:['🔗','Сопоставление (зал)'],
  dress:['👕','Одень героя'], mah:['🀄','Маджонг-слова'], holes:['🕳️','Лунки тем'],
  grid:['🔎','Сетка иероглифов'], hskpz:['🧩','Пазлы HSK'],
  dlg:['💬','Диалог-квест'], det:['🕵️','Детектив'], boss:['👹','Карточки-боссы'],
  ear:['👂','Аудирование-реакция'], jenga:['🧱','Слово-дженга'], trio:['🎯','Трио']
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
  var S = {gmatch:{}, snake:{}, mah:{}, jump:{}, grid:{}, holes:{}, hskpz:{}, dlg:{}, det:{}, ear:{}, jenga:{}, trio:{},
           boss:{cn:{}, ja:{}, ko:{}}, dress:{cn:{}, ja:{}, ko:{}}};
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
    for(i = 0; i < arr.length; i++){
      w = arr[i]; s = wChars(w);
      if(s){ S.jump[s] = 1; }
    }
    // v23: «Прыжки» на новых пулах HSK 1–7–9 (без «Счётных слов»)
    try{
      arr = hskPool('h79');
      for(i = 0; i < arr.length; i++){
        w = arr[i]; s = wChars(w);
        if(s){ S.jump[s] = 1; }
      }
    }catch(eJ){}
    // «Пазлы HSK» по-прежнему на старом банке HSK 1–6
    arr = A.pools(6).cum;
    for(i = 0; i < arr.length; i++){
      w = arr[i]; s = wChars(w);
      if(s) S.hskpz[s] = 1;
    }
    // v22: «Аудирование-реакция», «Слово-дженга», «Трио» и «Карточки-боссы»
    // используют новые пулы HSK 1..7–9 + «Счётные слова»
    var newSeen = {}, arrNew = [];
    try{ arrNew = hskPool('h79').concat(hskPool('cw')); }catch(e2){ arrNew = []; }
    for(i = 0; i < arrNew.length; i++){
      w = arrNew[i];
      if(!w || !w.h || !w.r) continue;
      var nk = w.n != null ? w.n : ('t:' + w.h + '|' + w.p);
      if(newSeen[nk]) continue;
      newSeen[nk] = 1;
      s = wChars(w);
      if(s){ S.boss.cn[s] = 1; S.ear[s] = 1; S.jenga[s] = 1; S.trio[s] = 1; }
      for(var bl = 0; bl < 2; bl++){
        var blang = bl === 0 ? 'ja' : 'ko';
        var binfo = learnInfo(blang, w);
        if(binfo.text) S.boss[blang][binfo.text] = 1;
      }
    }
  }catch(e){}
  arr = fgWordPool();
  for(i = 0; i < arr.length; i++){ s = wChars(arr[i]); if(s) S.grid[s] = 1; }
  // «Диалог-квест» и «Детектив»: целевые слова из сценариев
  try{
    for(i = 0; i < DLG_QUEST.scenes.length; i++){
      var dts = DLG_QUEST.scenes[i].turns || [];
      for(var dti = 0; dti < dts.length; dti++){
        w = wordByText(dts[dti].w); s = w ? wChars(w) : '';
        if(s) S.dlg[s] = 1;
      }
    }
    for(i = 0; i < DET_CASES.length; i++){
      var dtp = DET_CASES[i].places || [];
      for(var dpi = 0; dpi < dtp.length; dpi++){
        w = wordByText(dtp[dpi].w); s = w ? wChars(w) : '';
        if(s) S.det[s] = 1;
      }
    }
  }catch(e){}
  // «Лунки тем»: слово доступно, если при каком-то числе слов на тему оно попадает в темы-кандидаты
  try{
    for(var hdi = 0; hdi < HSK_DIFFS.length; hdi++){
      for(var ni = 0; ni < TH_NEED_OPTS.length; ni++){
        var cands = thCandidates(TH_NEED_OPTS[ni], HSK_DIFFS[hdi].key);
        for(var ci = 0; ci < cands.length; ci++){
          var cws = cands[ci].words;
          for(var wi = 0; wi < cws.length; wi++){ s = wChars(cws[wi]); if(s) S.holes[s] = 1; }
        }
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
      else if(m === 'boss'){ if(S.boss && S.boss.cn && S.boss.cn[text]) out.push('boss'); }
      else if(S[m] && S[m][text]) out.push(m);
    }
  }else{
    if(S.dress[lang] && S.dress[lang][text]) out.push('dress');
    if(S.boss && S.boss[lang] && S.boss[lang][text]) out.push('boss');
  }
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
    '<b>Прыжки</b><small>прыгай головой в верный ответ — расти в высоту · HSK 1–9 и алфавиты</small>' +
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
    '<b>Лунки тем</b><small>темы словаря и слов-групп: HSK 1–9 и счётные слова · от 3 до 25 слов в теме</small>' +
    '<em>🏆 рекорд: ' + (rec.holes ? rec.holes + ' очков' : '—') + '</em></button>' +
    '<button class="gz-card" data-gz="grid"><span class="gz-ico">🔎</span>' +
    '<b>Сетка иероглифов</b><small>найди в сетке 10×10 все иероглифы русского слова</small>' +
    '<em>🏆 рекорд: ' + (rec.grid ? rec.grid + ' очков' : '—') + ' · 🎁 наград: ' + awards(st, 'grid') + '</em></button>' +
    '<button class="gz-card" data-gz="dlg"><span class="gz-ico">💬</span>' +
    '<b>Диалог-квест</b><small>первая поездка в Китай: 5 локаций, выбирай верную реплику в диалоге</small>' +
    '<em>🏆 рекорд: ' + (rec.dlg ? rec.dlg + ' очков' : '—') + ' · 🎁 наград: ' + awards(st, 'dlg') + '</em></button>' +
    '<button class="gz-card" data-gz="det"><span class="gz-ico">🕵️</span>' +
    '<b>Детектив</b><small>визуальная новелла: читай китайские улики и раскрой дело</small>' +
    '<em>🎁 дел раскрыто: ' + detAwards(st) + ' из ' + DET_CASES.length + '</em></button>' +
    '<button class="gz-card" data-gz="boss"><span class="gz-ico">👹</span>' +
    '<b>Карточки-боссы</b><small>интервальные повторения как рейд: 8 боссов — HSK 1–9 и счётные слова, колода из 10 карточек · озвучка слов</small>' +
    '<em>🏆 рекорд: ' + (rec.boss ? rec.boss + ' очков' : '—') + ' · ⚔️ побед: ' + (function(){ var n = 0; for(var bi = 0; bi < BOSSES.length; bi++) if(awards(st, 'boss' + BOSSES[bi].id)) n++; return n; })() + '/' + BOSSES.length + '</em></button>' +
    '<button class="gz-card" data-gz="ear"><span class="gz-ico">👂</span>' +
    '<b>Аудирование-реакция</b><small>слышишь слово — быстро открываешь нужную из трёх дверей · HSK 1–9 и счётные слова · что показывать: иероглифы / пиньинь / перевод</small>' +
    '<em>🏆 рекорд: ' + (rec.ear ? rec.ear + ' очков' : '—') + ' · 🎁 наград: ' + awards(st, 'ear') + '</em></button>' +
    '<button class="gz-card" data-gz="jenga"><span class="gz-ico">🧱</span>' +
    '<b>Слово-дженга</b><small>верный ответ — новый блок наверх, ошибка — башня шатается · слова из твоих ошибок и повторений</small>' +
    '<em>🏆 рекорд: ' + (rec.jenga ? rec.jenga + ' блоков' : '—') + ' · 🎁 наград: ' + awards(st, 'jenga') + '</em></button>' +
    '<button class="gz-card" data-gz="trio"><span class="gz-ico">🎯</span>' +
    '<b>Трио</b><small>иероглиф · пиньинь · перевод — соедини три карточки в тройку одного цвета · HSK 1–9 и счётные слова, раунды без конца</small>' +
    '<em>🏆 рекорд: ' + (rec.trio ? rec.trio + ' троек' : '—') + ' · 🎁 наград: ' + awards(st, 'trio') + '</em></button>' +
    '<button class="gz-card" data-gz="gram"><span class="gz-ico">🏗️</span>' +
    '<b>Строитель грамматических структур</b><small>собери китайское предложение из кубиков по формуле структуры · перевод под формулой или за подсказкой · 6 уровней HSK 1–6</small>' +
    '<em>🏆 рекорд: ' + (rec.gram ? rec.gram + ' очков' : '—') + ' · 🎁 наград: ' + awards(st, 'gram') + '</em></button>' +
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
/* v23: сложности «Прыжков» — HSK 1..HSK 6, HSK 7–9 (только HSK, без счётных слов)
   плюс прежний режим «Алфавиты» (хирагана / катакана / хангыль). */
var JZ_ALPHA_DIFF = {key:'alpha', name:'Алфавиты', label:'Алфавиты', sub:'хирагана · катакана · хангыль', ico:'🔤'};
var JZ_DIFFS = HSK_DIFFS.slice(0, 7).concat([JZ_ALPHA_DIFF]);
var JZ_DIFF_MAP = {};
(function(){ for(var i = 0; i < JZ_DIFFS.length; i++) JZ_DIFF_MAP[JZ_DIFFS[i].key] = JZ_DIFFS[i]; })();
function jzDiff(d){
  if(d === 'alpha') return 'alpha';
  var k = hskDiffKey(d);
  return k === 'cw' ? 'h1' : k;
}
function jzDiffInfo(key){ return JZ_DIFF_MAP[jzDiff(key)] || JZ_DIFFS[0]; }
function jzDiffBtnsHtml(cur){
  var h = '', i;
  for(i = 0; i < JZ_DIFFS.length; i++){
    var d = JZ_DIFFS[i], sub = d.sub;
    if(d.key !== 'alpha'){
      var cnt = 0;
      try{ cnt = earPoolFor(d.key).length; }catch(e){}
      sub = d.sub + ' · ' + cnt + ' слов';
    }
    h += '<button class="er-diff' + (d.key === cur ? ' on' : '') + '" data-jz-diff="' + d.key + '">' +
      '<b>' + d.ico + ' ' + d.name + '</b><small>' + sub + '</small></button>';
  }
  return h;
}
function jzPaintDiff(){
  if(!J) return;
  var box = document.getElementById('jzDiffs');
  if(box) box.innerHTML = jzDiffBtnsHtml(J.diff);
  var lbl = document.getElementById('jzDiffLbl');
  if(lbl){ var di = jzDiffInfo(J.diff); lbl.textContent = di.ico + ' ' + di.name; }
}
function jzSetDiff(key){
  if(!J) return;
  key = jzDiff(key);
  J.diff = key;
  J.used = {}; J.lastN = null; J.lastType = null;
  var st = loadState(); st.jzDiff = key; saveState(st);
  jzPaintDiff();
  J.pending = false; J.hitLock = false; J.reveal = null; J.revealDelay = 0; J.pendingAt = 0;
  jzQuestion();
}
function jzPickWord(diff){
  var pool = earPoolFor(diff);
  if(!pool.length) return null;
  var usedN = 0, k;
  for(k in J.used){ if(J.used.hasOwnProperty(k)) usedN++; }
  if(usedN >= Math.floor(pool.length * 0.75)) J.used = {};
  var mustWeak = (J.correct > 0 && J.correct % 5 === 0);
  if(Math.random() < 0.25 || mustWeak){
    var weak = null;
    try{ weak = jgPriorityPool(); }catch(e){}
    if(weak && weak.length){
      for(var i = 0; i < 80; i++){
        var cw = weak[Math.floor(Math.random() * weak.length)];
        if(!cw || cw.n === J.lastN || J.used[cw.n]) continue;
        if(!hskWordInDiff(cw, diff)) continue;
        return cw;
      }
    }
  }
  for(var t = 0; t < 250; t++){
    var w = pool[Math.floor(Math.random() * pool.length)];
    if(!w || J.used[w.n] || w.n === J.lastN) continue;
    return w;
  }
  return pool[Math.floor(Math.random() * pool.length)];
}
function jzMakeHskQ(diff){
  var pool = earPoolFor(diff), w = jzPickWord(diff);
  if(!w || !pool.length) return null;
  J.used[w.n] = 1; J.lastN = w.n;
  var types = ['rt','ri','lw','lz'], type = types[Math.floor(Math.random() * types.length)];
  for(var tt = 0; tt < 6 && type === J.lastType; tt++) type = types[Math.floor(Math.random() * types.length)];
  J.lastType = type;
  var wantTr = (type === 'rt' || type === 'lw');
  function keyFn(c){ return wantTr ? shortTr(c.r) : wChars(c); }
  var okVal = keyFn(w), seen = {}, arr = [{t:okVal, w:w}], guard = 0, pass, src, c, v;
  seen[okVal] = 1;
  for(pass = 0; pass < 2 && arr.length < 4; pass++){
    src = pass === 0 ? pool : earPoolFor('h79');
    guard = 0;
    while(arr.length < 4 && guard++ < 600 && src.length){
      c = src[Math.floor(Math.random() * src.length)];
      if(!c || c.n === w.n) continue;
      v = keyFn(c);
      if(!v || seen[v]) continue;
      seen[v] = 1; arr.push({t:v, w:c});
    }
  }
  arr = shuffle(arr);
  var opts = [], optsW = [], i;
  for(i = 0; i < arr.length; i++){ opts.push(arr[i].t); optsW.push(arr[i].w); }
  var prompt, what = '', big = null, audio = null, pin = '';
  if(type === 'rt'){ prompt = 'Как переводится этот иероглиф?'; what = 'иероглиф'; big = wChars(w); pin = w.p || ''; }
  else if(type === 'ri'){ prompt = 'Какой это иероглиф?'; what = 'перевод'; big = shortTr(w.r); }
  else if(type === 'lw'){ prompt = 'Прослушай и выбери перевод'; what = 'аудио'; audio = w.h; }
  else { prompt = 'Прослушай и выбери иероглиф'; what = 'аудио'; audio = w.h; }
  return {kind:'hsk', type:type, prompt:prompt, what:what, big:big, pin:pin, audio:audio,
          opts:opts, optsW:optsW, answer:okVal, w:w, item:null};
}
function startJump(){
  stopJump();
  var body = document.getElementById('jumpBody');
  if(!body) return;
  var st0 = loadState(), jo = st0.jz || {}, showPin = jo.pin !== false, showTr = jo.tr === true;
  var diff0 = jzDiff(st0.jzDiff), di0 = jzDiffInfo(diff0);
  body.innerHTML =
    '<div class="mg-head"><button class="icon-btn" data-go="scr-games">←</button>' +
    '<div class="mg-title">🏃 Прыжки</div>' +
    '<div class="mg-stat"><span id="jzLives">♥♥♥</span> · <b id="jzH">0 м</b><small class="jz-dlbl" id="jzDiffLbl">' + di0.ico + ' ' + di0.name + '</small></div></div>' +
    '<div class="mg-note">W / ↑ / пробел — прыжок · A D / ← → — влево-вправо (на телефоне — кнопки ниже). ' +
    'Прыгай головой в блок с верным ответом: зелёный = растёшь в высоту, красный = ошибка.</div>' +
    '<div class="jz-diffbox"><div class="er-diffs-h">Выбери сложность:</div>' +
      '<div class="er-diffs er-diffs-hsk" id="jzDiffs">' + jzDiffBtnsHtml(diff0) + '</div></div>' +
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
       showPin:showPin, showTr:showTr, reveal:null, diff:diff0, used:{}, lastN:null, lastType:null,
       toast:'', toastT:0, toastMs:1000, toastOk:true, over:false, raf:0, keys:{l:false, r:false}};
  var cp = document.getElementById('jzShowPin'), ct = document.getElementById('jzShowTr');
  if(cp) cp.addEventListener('change', function(){ if(J){ J.showPin = cp.checked; saveJzOpts(); cp.blur(); } });
  if(ct) ct.addEventListener('change', function(){ if(J){ J.showTr = ct.checked; saveJzOpts(); ct.blur(); } });
  jzQuestion();
  J.raf = requestAnimationFrame(jzFrame);
  window.__jzJ = J;                                   // отладочный доступ (проверка механики)
  window.__jzFn = {q:jzQuestion, hit:jzHit, over:jzOver};
}
function stopJump(){
  if(!J) return;
  J.over = true;
  if(J.raf) cancelAnimationFrame(J.raf);
  if(window.__jzJ === J){ window.__jzJ = null; window.__jzFn = null; }
  J = null;
}
function jzQuestion(){
  if(!J) return;
  var q = null;
  if(J.diff === 'alpha'){
    var keys = ['hira', 'kata', 'hang'];
    q = makeQuestion(ALPHABETS[keys[Math.floor(Math.random() * 3)]], J.lastKind);
    J.lastKind = (q.kind === 'read2' || q.kind === 'find') ? q.kind : null;
  }else{
    q = jzMakeHskQ(J.diff);
    J.lastKind = null;
    if(!q){
      q = makeQuestion(ALPHABETS[keys[Math.floor(Math.random() * 3)]], J.lastKind);
      J.lastKind = (q.kind === 'read2' || q.kind === 'find') ? q.kind : null;
    }
  }
  J.q = q;
  J.reveal = null; J.revealDelay = 0; J.pendingAt = 0;
  var n = Math.min(q.opts.length, 8), gap = 8, x0 = 20;
  var bw = (J.W - 40 - gap * (n - 1)) / n;
  J.blocks = [];
  for(var i = 0; i < n; i++){
    var txt = String(q.opts[i]), hz = /[\u4e00-\u9fff]/.test(txt), ow = q.optsW && q.optsW[i];
    var pin = '', tr = '';
    if(hz){
      pin = (ow && ow.p) ? ow.p : cnPinyin(txt);
      tr = (ow && ow.r) ? shortTr(ow.r) : shortTr(cnRu(txt));
    }
    J.blocks.push({x:x0 + i * (bw + gap), w:bw, h:86,
                   t:txt, hz:hz, pin:pin, tr:tr,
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
    var jdi = jzDiffInfo(J.diff);
    fin.style.display = 'block';
    fin.innerHTML = '<h3>🏁 Игра окончена</h3>' +
      '<p>' + jdi.ico + ' Сложность: <b>' + jdi.name + '</b> (' + jdi.sub + ')<br>' +
      'Высота: <b>' + J.height + ' м</b> · верных ответов: <b>' + J.correct + '</b> · точность: <b>' + accPct(g) + '%</b><br>' +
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
/* сложность слов в «Лунках тем» (v22): HSK 1..HSK 7–9 и «Счётные слова» */
var TH_DIFFS = HSK_DIFFS;
function thDiff(){
  var st = loadState();
  return hskDiffKey(st.thDiff);
}
function thSetDiff(d){
  d = hskDiffKey(d);
  if(!HSK_DIFF_MAP[d]) return;
  var st = loadState();
  st.thDiff = d;
  saveState(st);
}
function thDiffLabel(d){
  return hskDiffInfo(d).label;
}
function thWordDiffOk(w, diff){
  return hskWordInDiff(w, diff);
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
  diff = hskDiffKey(diff);
  // «Счётные слова»: свои смысловые темы-группы классификаторов (hsk3.js → cwTopics)
  if(diff === 'cw' && HSK3_DATA && HSK3_DATA.cwTopics && HSK3_DATA.cwTopics.length){
    var cpool = hskPool('cw'), cby = {}, cc = [], ci, cj;
    for(ci = 0; ci < cpool.length; ci++){ var chh = wChars(cpool[ci]); if(chh && !cby[chh]) cby[chh] = cpool[ci]; }
    for(ci = 0; ci < HSK3_DATA.cwTopics.length; ci++){
      var ct = HSK3_DATA.cwTopics[ci], cws = [], cseen = {};
      var ctw = ct.words || [];
      for(cj = 0; cj < ctw.length; cj++){
        var cw = cby[ctw[cj]];
        if(!cw || !cw.h || !cw.p || !cw.r) continue;
        var chk = wChars(cw);
        if(!chk || chk.length > 4 || cseen[chk]) continue;
        cseen[chk] = 1; cws.push(cw);
      }
      if(cws.length < need) continue;
      cc.push({id:1000 + ci, name:ct.name, emoji:ct.emoji || thTopicEmoji(ct.name, ci), words:shuffle(cws)});
    }
    return shuffle(cc);
  }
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
  diff = hskDiffKey(diff);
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
  diff = hskDiffKey(diff || thDiff());
  if(chosen == null) chosen = thPickedTopics();
  var cands = thCandidates(need, diff), byId = {}, okChosen = [], i;
  for(i = 0; i < cands.length; i++) byId[cands[i].id] = 1;
  for(i = 0; i < chosen.length; i++) if(byId[chosen[i]]) okChosen.push(chosen[i]);
  var holes = okChosen.length ? okChosen.length : Math.min(TH_HOLES, cands.length);
  var D = window.INWORDS_DATA, all = (diff === 'cw' && HSK3_DATA && HSK3_DATA.cwTopics) ? HSK3_DATA.cwTopics.length : ((D && D.topics) ? D.topics.length : 0);
  return 'В партии: <b>' + holes + ' ' + thTopicsLabel(holes) + ' × ' + need + ' ' + thWordsLabel(need) + ' = ' + (holes * need) + ' слов</b>' +
    ' · сложность: <b>' + thDiffLabel(diff) + '</b>' +
    (okChosen.length ? ' · выбрано тем: <b>' + okChosen.length + '</b>' : '') + '<br>' +
    'Подходящих тем (' + thDiffLabel(diff) + '): <b>' + cands.length + '</b> из ' + all +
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
    'Выбери сложность, число слов и темы ниже — или оставь случайный выбор: подходящие темы подберутся сами!</div>' +
    '<div class="th-setup">' +
    '<div class="th-setup-title">Сложность слов</div>' +
    '<div class="th-needs th-diffs" role="group" aria-label="Сложность слов">';
  for(i = 0; i < TH_DIFFS.length; i++){
    var df = TH_DIFFS[i];
    h += '<button class="th-need th-diff' + (df.key === diff ? ' on' : '') + '" data-th-diff="' + df.key + '" title="' + esc(df.sub || df.label) + '">' + esc(df.label) + '</button>';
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
    '<button class="th-gear" data-th="setup" title="Изменить сложность, число слов и темы">⚙ ' + need + ' ' + thWordsLabel(need) + ' · ' + thDiffLabel(diff) + '</button></div>' +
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

/* ================= ДИАЛОГ-КВЕСТ =================
   Симулятор поездки: 5 локаций, в каждой гид/продавец/полицейский говорят
   по-китайски, а игрок выбирает подходящую реплику из трёх вариантов.
   Верный ответ с первой попытки +10, после ошибки +4; ошибка отнимает ♥.
   За пройденную локацию возвращается +1 ♥ (до 3). */
var DLG_QUEST = {
  title: 'Первая поездка в Китай',
  scenes: [
    {id:'airport', emoji:'🛬', name:'Аэропорт', zh:'机场', npc:'司机', npcPy:'sījī', npcRu:'водитель такси', npcEmoji:'🚕', turns:[
      {npc:'你好！你要去哪儿？', py:'Nǐ hǎo! Nǐ yào qù nǎr?', ru:'Здравствуйте! Куда вам нужно?', w:'酒店', opts:[
        {zh:'我要去酒店。', py:'Wǒ yào qù jiǔdiàn.', ru:'Мне нужно в отель.', ok:true, fb:'Отлично! Садитесь, пожалуйста.'},
        {zh:'我要去中国。', py:'Wǒ yào qù Zhōngguó.', ru:'Мне нужно в Китай.', fb:'Ты уже в Китае! Скажи точнее, куда именно.'},
        {zh:'我不想去。', py:'Wǒ bù xiǎng qù.', ru:'Я не хочу никуда ехать.', fb:'Тогда зачем тебе такси?'}
      ]},
      {npc:'好的。你的酒店叫什么名字？', py:'Hǎo de. Nǐ de jiǔdiàn jiào shénme míngzi?', ru:'Хорошо. Как называется твой отель?', w:'名字', opts:[
        {zh:'叫“月亮酒店”。', py:'Jiào “Yuèliang Jiǔdiàn”.', ru:'Называется «Лунный отель».', ok:true, fb:'«Лунный отель»? Знаю, это в центре!'},
        {zh:'我喜欢中国菜。', py:'Wǒ xǐhuan Zhōngguó cài.', ru:'Я люблю китайскую кухню.', fb:'Водитель спросил название отеля, а не про еду.'},
        {zh:'我今年二十岁。', py:'Wǒ jīnnián èrshí suì.', ru:'Мне в этом году двадцать лет.', fb:'Это ответ на вопрос «Сколько тебе лет?».'}
      ]},
      {npc:'好的，二十分钟到。', py:'Hǎo de, èrshí fēnzhōng dào.', ru:'Хорошо, доедем за двадцать минут.', w:'谢谢', opts:[
        {zh:'太好了，谢谢！', py:'Tài hǎo le, xièxie!', ru:'Отлично, спасибо!', ok:true, fb:'Пожалуйста! Приятной поездки.'},
        {zh:'不客气。', py:'Bù kèqi.', ru:'Не за что.', fb:'«Не за что» говорят в ответ на «спасибо», а здесь благодарят тебя.'},
        {zh:'对不起，我不知道。', py:'Duìbuqǐ, wǒ bù zhīdào.', ru:'Извините, я не знаю.', fb:'Водитель только что сказал, что доедете за 20 минут.'}
      ]}
    ]},
    {id:'hotel', emoji:'🏨', name:'Отель', zh:'酒店', npc:'服务员', npcPy:'fúwùyuán', npcRu:'администратор', npcEmoji:'👩‍💼', turns:[
      {npc:'你好！欢迎！请问你要几个房间？', py:'Nǐ hǎo! Huānyíng! Qǐngwèn nǐ yào jǐ gè fángjiān?', ru:'Здравствуйте! Добро пожаловать! Сколько вам нужно комнат?', w:'房间', opts:[
        {zh:'我要一个房间。', py:'Wǒ yào yí gè fángjiān.', ru:'Мне нужна одна комната.', ok:true, fb:'Конечно! Одну минуту.'},
        {zh:'我要一杯咖啡。', py:'Wǒ yào yì bēi kāfēi.', ru:'Мне нужна чашка кофе.', fb:'Это отель, а не кафе: спрашивают про комнаты.'},
        {zh:'我不知道。', py:'Wǒ bù zhīdào.', ru:'Я не знаю.', fb:'Ты же бронировал номер — скажи, сколько комнат нужно.'}
      ]},
      {npc:'好的，这是你的钥匙。电梯在左边。', py:'Hǎo de, zhè shì nǐ de yàoshi. Diàntī zài zuǒbian.', ru:'Хорошо, вот ваш ключ. Лифт слева.', w:'电梯', opts:[
        {zh:'谢谢！电梯在左边吗？', py:'Xièxie! Diàntī zài zuǒbian ma?', ru:'Спасибо! Лифт слева?', ok:true, fb:'Да, да! Вон там, слева.'},
        {zh:'谢谢！我要去买东西。', py:'Xièxie! Wǒ yào qù mǎi dōngxi.', ru:'Спасибо! Я пойду за покупками.', fb:'Сначала поднимись в номер — лифт слева.'},
        {zh:'对不起，电梯是红色的。', py:'Duìbuqǐ, diàntī shì hóngsè de.', ru:'Извините, лифт красный.', fb:'Цвет лифта здесь ни при чём.'}
      ]},
      {npc:'在五楼。你的房间在右边。', py:'Zài wǔ lóu. Nǐ de fángjiān zài yòubian.', ru:'На пятом этаже. Ваша комната справа.', w:'早餐', opts:[
        {zh:'好的。早餐几点开始？', py:'Hǎo de. Zǎocān jǐ diǎn kāishǐ?', ru:'Хорошо. Во сколько начинается завтрак?', ok:true, fb:'В семь утра. Приятного отдыха!'},
        {zh:'好的。我要去机场。', py:'Hǎo de. Wǒ yào qù jīchǎng.', ru:'Хорошо. Мне нужно в аэропорт.', fb:'Ты только что приехал из аэропорта! Сначала отдохни в номере.'},
        {zh:'好的。这是你的钥匙。', py:'Hǎo de. Zhè shì nǐ de yàoshi.', ru:'Хорошо. Вот ваш ключ.', fb:'Ключ уже у тебя — лучше спроси про завтрак.'}
      ]}
    ]},
    {id:'cafe', emoji:'🍜', name:'Кафе', zh:'餐厅', npc:'服务员', npcPy:'fúwùyuán', npcRu:'официант', npcEmoji:'🧑‍🍳', turns:[
      {npc:'你好！请问你要吃什么？', py:'Nǐ hǎo! Qǐngwèn nǐ yào chī shénme?', ru:'Здравствуйте! Что будете есть?', w:'面条儿', opts:[
        {zh:'我要一碗面条儿。', py:'Wǒ yào yì wǎn miàntiáor.', ru:'Мне одну миску лапши.', ok:true, fb:'Хорошо! Наша лапша очень вкусная.'},
        {zh:'我要一双鞋。', py:'Wǒ yào yì shuāng xié.', ru:'Мне пару туфель.', fb:'Здесь кафе, а не обувной магазин!'},
        {zh:'我不饿。', py:'Wǒ bú è.', ru:'Я не голоден.', fb:'Ты пришёл в кафе — наверняка хочешь есть. Закажи что-нибудь!'}
      ]},
      {npc:'好的。你要喝什么？', py:'Hǎo de. Nǐ yào hē shénme?', ru:'Хорошо. Что будете пить?', w:'茶', opts:[
        {zh:'我要一杯茶。', py:'Wǒ yào yì bēi chá.', ru:'Мне чашку чая.', ok:true, fb:'Сейчас принесу.'},
        {zh:'我要一个苹果。', py:'Wǒ yào yí gè píngguǒ.', ru:'Мне одно яблоко.', fb:'Вопрос был «что пить?», а яблоко едят.'},
        {zh:'我不喝米饭。', py:'Wǒ bù hē mǐfàn.', ru:'Я не пью рис.', fb:'Рис не пьют — это еда!'}
      ]},
      {npc:'这是你的茶。还要别的吗？', py:'Zhè shì nǐ de chá. Hái yào bié de ma?', ru:'Вот ваш чай. Что-нибудь ещё?', w:'多少', opts:[
        {zh:'不用了，谢谢。一共多少钱？', py:'Búyòng le, xièxie. Yígòng duōshao qián?', ru:'Больше ничего, спасибо. Сколько всего?', ok:true, fb:'Восемнадцать юаней. Спасибо!'},
        {zh:'我要一个房间。', py:'Wǒ yào yí gè fángjiān.', ru:'Мне нужна комната.', fb:'Ты в кафе, а не в отеле.'},
        {zh:'我不知道。', py:'Wǒ bù zhīdào.', ru:'Я не знаю.', fb:'Ты же знаешь, хочешь ли ещё что-нибудь!'}
      ]}
    ]},
    {id:'shop', emoji:'🛍️', name:'Магазин', zh:'商店', npc:'售货员', npcPy:'shòuhuòyuán', npcRu:'продавец', npcEmoji:'🧑‍💼', turns:[
      {npc:'你好！你想买什么？', py:'Nǐ hǎo! Nǐ xiǎng mǎi shénme?', ru:'Здравствуйте! Что вы хотите купить?', w:'外套', opts:[
        {zh:'我想买一件蓝色的外套。', py:'Wǒ xiǎng mǎi yí jiàn lánsè de wàitào.', ru:'Я хочу купить синюю куртку.', ok:true, fb:'Отличный выбор! Посмотри вон ту.'},
        {zh:'我想吃一个苹果。', py:'Wǒ xiǎng chī yí gè píngguǒ.', ru:'Я хочу съесть яблоко.', fb:'В магазине одежды яблок не продают.'},
        {zh:'我想去机场。', py:'Wǒ xiǎng qù jīchǎng.', ru:'Я хочу в аэропорт.', fb:'Вопрос был о том, что ты хочешь купить.'}
      ]},
      {npc:'这件蓝色的怎么样？', py:'Zhè jiàn lánsè de zěnmeyàng?', ru:'Как вам эта синяя?', w:'钱', opts:[
        {zh:'很漂亮！多少钱？', py:'Hěn piàoliang! Duōshao qián?', ru:'Очень красивая! Сколько стоит?', ok:true, fb:'Сто восемьдесят юаней.'},
        {zh:'这是你的钥匙。', py:'Zhè shì nǐ de yàoshi.', ru:'Вот ваш ключ.', fb:'Ключ тут ни при чём — продавец спрашивает, нравится ли куртка.'},
        {zh:'我去过中国。', py:'Wǒ qù guo Zhōngguó.', ru:'Я бывал в Китае.', fb:'Ты и сейчас в Китае! Ответь про куртку.'}
      ]},
      {npc:'一百八十块。', py:'Yìbǎi bāshí kuài.', ru:'Сто восемьдесят юаней.', w:'便宜', opts:[
        {zh:'太贵了！便宜一点儿吧。', py:'Tài guì le! Piányi yìdiǎnr ba.', ru:'Слишком дорого! Сделайте немного дешевле.', ok:true, fb:'Хорошо, для вас — сто пятьдесят.'},
        {zh:'好的，我吃完了。', py:'Hǎo de, wǒ chī wán le.', ru:'Хорошо, я доел.', fb:'Ты не в кафе: речь о цене куртки.'},
        {zh:'太便宜了！我买十个。', py:'Tài piányi le! Wǒ mǎi shí gè.', ru:'Слишком дёшево! Куплю десять.', fb:'Сто восемьдесят — совсем не дёшево. Поторгуйся!'}
      ]}
    ]},
    {id:'street', emoji:'🗺️', name:'Музей', zh:'博物馆', npc:'警察', npcPy:'jǐngchá', npcRu:'полицейский', npcEmoji:'👮', turns:[
      {npc:'你好！需要帮忙吗？', py:'Nǐ hǎo! Xūyào bāngmang ma?', ru:'Здравствуйте! Нужна помощь?', w:'博物馆', opts:[
        {zh:'是的，请问博物馆在哪儿？', py:'Shì de, qǐngwèn bówùguǎn zài nǎr?', ru:'Да, скажите, где находится музей?', ok:true, fb:'Музей недалеко отсюда.'},
        {zh:'我喜欢喝茶。', py:'Wǒ xǐhuan hē chá.', ru:'Я люблю пить чай.', fb:'Полицейский спрашивает, нужна ли помощь.'},
        {zh:'你是医生吗？', py:'Nǐ shì yīshēng ma?', ru:'Вы врач?', fb:'Он в форме полицейского, а не врача.'}
      ]},
      {npc:'博物馆在前面。你走路去吗？', py:'Bówùguǎn zài qiánmiàn. Nǐ zǒulù qù ma?', ru:'Музей впереди. Вы пойдёте пешком?', w:'分钟', opts:[
        {zh:'是的。走路要几分钟？', py:'Shì de. Zǒulù yào jǐ fēnzhōng?', ru:'Да. Сколько минут идти пешком?', ok:true, fb:'Минут пять.'},
        {zh:'好的，我坐飞机去。', py:'Hǎo de, wǒ zuò fēijī qù.', ru:'Хорошо, я полечу на самолёте.', fb:'Музей совсем рядом — самолёт не нужен.'},
        {zh:'不，我要买衣服。', py:'Bù, wǒ yào mǎi yīfu.', ru:'Нет, я хочу купить одежду.', fb:'Вопрос был о том, пойдёшь ли ты пешком.'}
      ]},
      {npc:'五分钟。就在那个红色的大楼里。', py:'Wǔ fēnzhōng. Jiù zài nàge hóngsè de dàlóu lǐ.', ru:'Минут пять. Вон в том красном здании.', w:'知道', opts:[
        {zh:'我知道了，谢谢你！', py:'Wǒ zhīdào le, xièxie nǐ!', ru:'Понял, спасибо!', ok:true, fb:'Не за что! Удачного дня!'},
        {zh:'五分钟？太远了，我不去。', py:'Wǔ fēnzhōng? Tài yuǎn le, wǒ bú qù.', ru:'Пять минут? Слишком далеко, не пойду.', fb:'Пять минут пешком — совсем недалеко!'},
        {zh:'不客气。', py:'Bù kèqi.', ru:'Не за что.', fb:'«Не за что» говорят в ответ на спасибо, а здесь благодарят тебя.'}
      ]}
    ]}
  ]
};
var DL = null;
var wbtCache = null;
function wordByText(txt){
  if(!wbtCache){
    wbtCache = {};
    var p = [];
    try{ p = A.pools(6).cum; }catch(e){}
    for(var i = 0; i < p.length; i++){
      var w = p[i]; if(!w) continue;
      var s = wChars(w);
      if(s && !wbtCache[s]) wbtCache[s] = w;
      if(w.h && !wbtCache[w.h]) wbtCache[w.h] = w;
    }
  }
  return wbtCache[txt] || null;
}
function startDlg(){
  stopDlg();
  var body = document.getElementById('dlgBody');
  if(!body) return;
  var st0 = loadState(), showTr = !!st0.dlgTr, total = 0, i, ords = [];
  for(i = 0; i < DLG_QUEST.scenes.length; i++){
    var sturns = DLG_QUEST.scenes[i].turns;
    total += sturns.length;
    ords.push(sturns.map(function(tn){ return shuffle(tn.opts.map(function(_, oi){ return oi; })); }));
  }
  DL = {si:0, ti:0, hearts:3, maxHearts:3, score:0, ok:0, bad:0, mistakes:0, lock:false, showTr:showTr,
        over:false, turnMistake:false, timer:0, total:total, ords:ords};
  body.innerHTML =
    '<div class="mg-head"><button class="icon-btn" data-go="scr-games">←</button>' +
    '<div class="mg-title">💬 Диалог-квест</div>' +
    '<div class="mg-stat"><span id="dlgLives"></span> · ⭐ <b id="dlgScore">0</b></div></div>' +
    '<div class="dlg-route" id="dlgRoute"></div>' +
    '<div class="dlg-top"><span class="mg-note">Слушай собеседника и выбирай подходящую реплику. Ошибка отнимает ♥, за пройденную локацию +1 ♥ (до 3).</span>' +
      '<label class="jz-chk"><input type="checkbox" id="dlgTr"' + (showTr ? ' checked' : '') + '><span>Перевод</span></label></div>' +
    '<div id="dlgScene"></div>' +
    '<div class="mg-fin" id="dlgFin" style="display:none"></div>';
  var ct = document.getElementById('dlgTr');
  if(ct) ct.addEventListener('change', function(){
    if(!DL) return;
    DL.showTr = ct.checked;
    var s = loadState(); s.dlgTr = ct.checked; saveState(s);
    dlgPaint(); ct.blur();
  });
  dlgPaint();
  dlgSpeakNpc();
}
function stopDlg(){
  if(DL){ DL.over = true; if(DL.timer){ clearTimeout(DL.timer); DL.timer = 0; } }
  DL = null;
}
function dlgPaintStats(){
  if(!DL) return;
  var lives = document.getElementById('dlgLives'), score = document.getElementById('dlgScore');
  if(lives) lives.innerHTML = '<span class="fg-hearts' + (DL.hearts <= 1 ? ' fg-low' : '') + '">' + livesTxt(DL.hearts, DL.maxHearts) + '</span>';
  if(score) score.textContent = DL.score;
}
function dlgSpeakNpc(){
  if(!DL || DL.over) return;
  var sc = DLG_QUEST.scenes[DL.si], t = sc && sc.turns[DL.ti];
  if(t) A.speak(t.npc, 'cn');
}
function dlgPaint(){
  if(!DL) return;
  var route = document.getElementById('dlgRoute');
  if(route){
    var rh = '';
    for(var i = 0; i < DLG_QUEST.scenes.length; i++){
      var sc0 = DLG_QUEST.scenes[i];
      var cls = i < DL.si ? 'done' : (i === DL.si ? 'cur' : '');
      rh += '<span class="dlg-stop ' + cls + '"><i>' + (i < DL.si ? '✓' : sc0.emoji) + '</i><b>' + esc(sc0.name) + '</b></span>';
    }
    route.innerHTML = rh;
  }
  dlgPaintStats();
  var el = document.getElementById('dlgScene');
  if(!el) return;
  var sc = DLG_QUEST.scenes[DL.si], t = sc.turns[DL.ti], oi, o;
  if(!sc || !t){ el.innerHTML = ''; return; }
  var h = '<div class="dlg-scene">' +
    '<div class="dlg-set"><span class="dlg-set-emoji">' + sc.emoji + '</span><span><b>' + esc(sc.name) + '</b> · ' + esc(sc.zh) +
      '<small>Реплика ' + (DL.ti + 1) + ' из ' + sc.turns.length + '</small></span></div>' +
    '<div class="dlg-npc"><span class="dlg-ava">' + sc.npcEmoji + '</span>' +
      '<div class="dlg-bubble"><div class="dlg-npc-name">' + esc(sc.npc) + (sc.npcPy ? ' <i>' + esc(sc.npcPy) + '</i>' : '') +
        (sc.npcRu ? ' · ' + esc(sc.npcRu) : '') + '</div>' +
      '<div class="dlg-zh">' + esc(t.npc) + '</div><div class="dlg-py">' + esc(t.py) + '</div>' +
      ((DL.showTr || DL.turnMistake) ? '<div class="dlg-ru">' + esc(t.ru) + '</div>' : '') +
      '<button class="dlg-snd" data-dlg="say" aria-label="повторить">🔊</button>' +
      '</div></div>' +
    '<div class="dlg-replies">';
  var ord = (DL.ords && DL.ords[DL.si] && DL.ords[DL.si][DL.ti]) || t.opts.map(function(_, k){ return k; });
  for(var oiPos = 0; oiPos < ord.length; oiPos++){
    oi = ord[oiPos];
    o = t.opts[oi];
    h += '<button class="dlg-opt" data-dlg-opt="' + oi + '">' +
      '<span class="dlg-opt-zh">' + esc(o.zh) + '</span>' +
      '<span class="dlg-opt-py">' + esc(o.py) + '</span>' +
      (DL.showTr ? '<span class="dlg-opt-ru">' + esc(o.ru) + '</span>' : '') +
      '</button>';
  }
  h += '</div><div class="dlg-fb" id="dlgFb"></div></div>';
  el.innerHTML = h;
}
function dlgClick(oi){
  if(!DL || DL.over || DL.lock) return;
  var sc = DLG_QUEST.scenes[DL.si], t = sc.turns[DL.ti], o = t.opts[oi];
  if(!o) return;
  var btn = document.querySelector('#dlgScene [data-dlg-opt="' + oi + '"]');
  var w = wordByText(t.w);
  if(o.ok){
    DL.lock = true;
    var gain = DL.turnMistake ? 4 : 10;
    DL.score += gain; DL.ok++;
    if(w) learnHit('cn', w, 'dlg', true);
    if(btn) btn.className = 'dlg-opt dlg-ok';
    var btns0 = document.querySelectorAll('#dlgScene .dlg-opt');
    for(var i = 0; i < btns0.length; i++){ btns0[i].disabled = true; }
    var fb = document.getElementById('dlgFb');
    if(fb) fb.innerHTML = '<span class="ok">✓ +' + gain + ' · ' + esc(o.fb || '') + '</span>' +
      '<small>' + esc(o.zh) + ' — ' + esc(o.ru) + '</small>';
    blip(true);
    A.speak(o.zh, 'cn');
    dlgPaintStats();
    var self = DL;
    DL.timer = setTimeout(function(){
      if(DL !== self || self.over) return;
      self.timer = 0; self.lock = false; self.turnMistake = false; self.ti++;
      if(self.ti >= sc.turns.length) dlgSceneDone();
      else { dlgPaint(); dlgSpeakNpc(); }
    }, 1600);
  }else{
    DL.turnMistake = true; DL.hearts--; DL.bad++; DL.mistakes++;
    if(w){ learnHit('cn', w, 'dlg', false); markWeak(w.n, wChars(w), 'dlg'); }
    if(btn){ btn.className = 'dlg-opt dlg-bad'; btn.disabled = true; }
    blip(false);
    var fb2 = document.getElementById('dlgFb');
    if(fb2) fb2.innerHTML = '<span class="bad">✗ ' + esc(o.fb || '') + '</span>';
    var bubble = document.querySelector('#dlgScene .dlg-bubble');
    if(bubble && !bubble.querySelector('.dlg-ru')){
      var d = document.createElement('div'); d.className = 'dlg-ru'; d.textContent = t.ru;
      var snd = bubble.querySelector('.dlg-snd');
      bubble.insertBefore(d, snd);
    }
    var optsEls = document.querySelectorAll('#dlgScene .dlg-opt');
    for(var k = 0; k < optsEls.length; k++){
      if(optsEls[k].querySelector('.dlg-opt-ru')) continue;
      var oidx = +optsEls[k].getAttribute('data-dlg-opt');
      var sp = document.createElement('span'); sp.className = 'dlg-opt-ru'; sp.textContent = t.opts[oidx].ru;
      optsEls[k].appendChild(sp);
    }
    dlgPaintStats();
    if(DL.hearts <= 0){
      DL.lock = true;
      var self2 = DL;
      DL.timer = setTimeout(function(){ if(DL === self2 && !self2.over) dlgFinish(false); }, 900);
    }
  }
}
function dlgSceneDone(){
  if(!DL || DL.over) return;
  if(DL.hearts <= 0){ dlgFinish(false); return; }
  if(DL.hearts < DL.maxHearts) DL.hearts++;
  DL.si++;
  if(DL.si >= DLG_QUEST.scenes.length){ dlgFinish(true); return; }
  DL.ti = 0; DL.turnMistake = false; DL.lock = false; DL.timer = 0;
  dlgPaint();
  dlgSpeakNpc();
}
function dlgFinish(win){
  if(!DL || DL.over) return;
  DL.over = true; DL.lock = true;
  if(DL.timer){ clearTimeout(DL.timer); DL.timer = 0; }
  var st = loadState();
  var rec = saveRec('dlg', DL.score, 'max');
  if(win) addAward('dlg', 1);
  gsAdd('dlg', DL.ok, DL.bad, {best: rec.best});
  st = loadState();
  var stars = win ? (DL.mistakes === 0 ? 3 : (DL.mistakes <= 3 ? 2 : 1)) : 0;
  var starsTxt = win ? new Array(stars + 1).join('⭐') : '';
  var rank = !win ? 'Поездка сорвалась…' : (stars === 3 ? 'Идеально! Ты говоришь как местный!' : (stars === 2 ? 'Отличная поездка!' : 'Ты добрался до музея!'));
  var weak = weakTop(st, 4);
  var weakTxt = weak.length ? '<div class="mg-weak">🧠 Слабые места: ' + weak.map(function(x){ return esc(x.label) + ' ×' + x.n; }).join(' · ') + '</div>' : '';
  var sceneEl = document.getElementById('dlgScene');
  if(sceneEl) sceneEl.innerHTML = '';
  var fin = document.getElementById('dlgFin');
  if(fin){
    fin.style.display = 'block';
    fin.innerHTML = '<h3>' + (win ? '🎉 Ты добрался до музея!' : '💔 Сердца закончились') + '</h3>' +
      (win ? '<div class="dlg-stars">' + starsTxt + '</div>' : '') +
      '<p><b>' + rank + '</b><br>⭐ Очки: <b>' + DL.score + '</b> · верных ответов: <b>' + DL.ok + '</b> · ошибок: <b>' + DL.bad + '</b>' +
      (win ? '<br>🎁 +1 награда (всего: ' + awards(st, 'dlg') + ')' : '<br>Пройди квест без потери всех сердец — получишь награду!') +
      '<br>🏆 Рекорд: <b>' + rec.best + '</b>' + (rec.isRec ? ' — новый!' : '') + '</p>' + weakTxt +
      '<div class="row2"><button class="btn know" data-dlg="again">Ещё раз</button>' +
      '<button class="btn" data-go="scr-games">В меню</button></div>';
  }
  fanfare();
}

/* ================= ДЕТЕКТИВ / ВИЗУАЛЬНАЯ НОВЕЛЛА =================
   Дело = 4 места осмотра (в каждом китайская улика и вопрос «что это значит?»)
   + обвинение (выбор подозреваемого) + мотив. Ошибки отнимают ♥.
   Улики копятся в блокноте, в конце — развязка и звание сыщика. */
var DET_CASES = [
  {
    id:'cup', ico:'☕', title:'Тайна синей чашки', sub:'кафе «Луна» · пятница, вечер', scene:'☕',
    intro:'Кафе «Луна», пятница, вечер. Весь день шёл дождь. После закрытия выяснилось: с полки пропала старинная синяя чашка. В кафе были только трое — и все уже ушли. Осмотри места, собери улики и назови вора!',
    suspects:[
      {id:'li', emoji:'👨‍🏫', zh:'李老师', py:'Lǐ lǎoshī', ru:'учитель Ли', bio:'Постоянный гость. Всегда носит чёрный зонт.'},
      {id:'wang', emoji:'🧑‍🍳', zh:'小王', py:'Xiǎo Wáng', ru:'официант Сяо Ван', bio:'Работает в кафе уже год. Живёт в соседнем доме.'},
      {id:'zhang', emoji:'👨‍⚕️', zh:'张医生', py:'Zhāng yīshēng', ru:'врач Чжан', bio:'Приходит после смены. Носит белый халат.'}
    ],
    places:[
      {emoji:'🍽️', name:'Зал кафе', zh:'桌子上没有蓝色的杯子。', py:'Zhuōzi shàng méiyǒu lánsè de bēizi.',
       ru:'На столе нет синей чашки.', w:'杯子', ev:'На столе нет синей чашки.',
       q:'Что это значит?', opts:[
         {t:'На столе нет синей чашки.', ok:true},
         {t:'На столе стоит синяя чашка.'},
         {t:'На столе нет синей куртки.'}
       ]},
      {emoji:'🪟', name:'Кухня', zh:'窗户开着，地上有水。', py:'Chuānghu kāizhe, dìshang yǒu shuǐ.',
       ru:'Окно открыто, на полу вода.', w:'窗户', ev:'Окно открыто, на полу вода — кто-то вылез через окно.',
       q:'Что это значит?', opts:[
         {t:'Окно открыто, на полу вода.', ok:true},
         {t:'Окно закрыто, на полу сухо.'},
         {t:'Окно открыто, на полу чашка.'}
       ]},
      {emoji:'🧥', name:'Вешалка', zh:'白色的外套口袋里有一些土。', py:'Báisè de wàitào kǒudai lǐ yǒu yìxiē tǔ.',
       ru:'В кармане белого халата немного земли.', w:'口袋', ev:'В кармане белого халата — земля.',
       q:'Что это значит?', opts:[
         {t:'В кармане белого халата есть земля.', ok:true},
         {t:'В кармане белого халата есть синяя чашка.'},
         {t:'В кармане чёрной куртки есть земля.'}
       ]},
      {emoji:'🌿', name:'Сад', zh:'花园里，窗户下面有一个蓝色的杯子。', py:'Huāyuán lǐ, chuānghu xiàmiàn yǒu yí gè lánsè de bēizi.',
       ru:'В саду под окном лежит синяя чашка.', w:'花园', ev:'Синяя чашка лежала в саду под окном.',
       q:'Что это значит?', opts:[
         {t:'В саду под окном лежит синяя чашка.', ok:true},
         {t:'В саду под окном лежит синяя куртка.'},
         {t:'В саду на столе стоит синяя чашка.'}
       ]}
    ],
    culprit:'zhang',
    whyQ:'Почему ты так думаешь?',
    why:[
      {t:'В кармане белого халата врача была земля, а чашка лежала в саду под окном.', ok:true},
      {t:'У учителя Ли был чёрный зонт, и он весь вечер сидел в зале.'},
      {t:'Официант Сяо Ван живёт в соседнем доме.'}
    ],
    solution:'Врач Чжан признался: он давно хотел подарить дочери такую же синюю чашку. Когда он увидел её на полке, то не удержался, вылез в окно, но чашка выпала в саду. Чжан извинился и вернул чашку.',
    ranks:['🏆 名探偵 · Гениальный сыщик!', '🥈 Опытный сыщик', '🥉 Начинающий детектив']
  },
  {
    id:'cake', ico:'🎂', title:'Кто съел торт?', sub:'дом семьи Чжан · воскресенье, 16:00', scene:'🎂',
    intro:'Мама испекла большой шоколадный торт и поставила его на стол в гостиной. В 17:00 торт исчез! Дома были только трое. Осмотри комнаты, собери улики и выясни, кто съел торт.',
    suspects:[
      {id:'ming', emoji:'👦', zh:'小明', py:'Xiǎo Míng', ru:'младший брат Мин', bio:'Очень любит сладкое. Весь день играл у себя в комнате.'},
      {id:'dad', emoji:'👨', zh:'爸爸', py:'Bàba', ru:'папа', bio:'Весь день смотрел футбол в гостиной.'},
      {id:'dog', emoji:'🐕', zh:'大黄', py:'Dàhuáng', ru:'пёс Да Хуан', bio:'Живёт в саду. Очень любит мясо, но не любит сладкое.'}
    ],
    places:[
      {emoji:'🛋️', name:'Гостиная', zh:'桌子上只有一个空盘子。', py:'Zhuōzi shàng zhǐyǒu yí gè kōng pánzi.',
       ru:'На столе только пустая тарелка.', w:'空', ev:'На столе только пустая тарелка — торт съеден.',
       q:'Что это значит?', opts:[
         {t:'На столе только пустая тарелка.', ok:true},
         {t:'На столе лежит большой торт.'},
         {t:'На столе только пустая чашка.'}
       ]},
      {emoji:'🔪', name:'Кухня', zh:'厨房的桌子上有一把刀。', py:'Chúfáng de zhuōzi shàng yǒu yì bǎ dāo.',
       ru:'На столе на кухне лежит нож.', w:'刀', ev:'На кухонном столе лежит нож — торт резали ножом.',
       q:'Что это значит?', opts:[
         {t:'На столе на кухне лежит нож.', ok:true},
         {t:'На столе на кухне лежит торт.'},
         {t:'На столе на кухне лежит синяя чашка.'}
       ]},
      {emoji:'🚪', name:'У комнаты Мина', zh:'在小明的房间门口，地上有巧克力。', py:'Zài Xiǎo Míng de fángjiān ménkǒu, dìshang yǒu qiǎokèlì.',
       ru:'У двери комнаты Мина на полу шоколад.', w:'巧克力', ev:'У двери комнаты Мина на полу шоколад.',
       q:'Что это значит?', opts:[
         {t:'У двери комнаты Мина на полу шоколад.', ok:true},
         {t:'У двери комнаты Мина на полу молоко.'},
         {t:'В комнате Мина на столе шоколад.'}
       ]},
      {emoji:'🐕', name:'Сад', zh:'大黄在花园里吃肉。', py:'Dàhuáng zài huāyuán lǐ chī ròu.',
       ru:'Да Хуан ест мясо в саду.', w:'肉', ev:'Пёс Да Хуан ест мясо в саду, а не торт.',
       q:'Что это значит?', opts:[
         {t:'Да Хуан ест мясо в саду.', ok:true},
         {t:'Да Хуан ест торт в саду.'},
         {t:'Да Хуан спит в комнате.'}
       ]}
    ],
    culprit:'ming',
    whyQ:'Почему ты так думаешь?',
    why:[
      {t:'У двери комнаты Мина на полу шоколад, а на кухне — нож.', ok:true},
      {t:'Пёс Да Хуан живёт в саду.', ok:false},
      {t:'Папа весь день смотрел телевизор.', ok:false}
    ],
    solution:'Мин признался: он давно хотел попробовать мамин торт, взял на кухне нож, отрезал большой кусок и убежал в комнату. По дороге он рассыпал шоколад. Торт был очень вкусный, но мама всё равно немного сердилась!',
    ranks:['🏆 名探偵 · Гениальный сыщик!', '🥈 Опытный сыщик', '🥉 Начинающий детектив']
  }
];
var DT = null;
function detAwards(st){
  var n = 0;
  for(var i = 0; i < DET_CASES.length; i++) n += awards(st, 'det_' + DET_CASES[i].id);
  return n;
}
function renderDetMenu(){
  stopDet();
  var body = document.getElementById('detBody');
  if(!body) return;
  var st = loadState();
  var h = '<div class="mg-head"><button class="icon-btn" data-go="scr-games">←</button>' +
    '<div class="mg-title">🕵️ Детектив</div>' +
    '<div class="mg-stat">🎁 дел раскрыто: <b>' + detAwards(st) + '</b></div></div>' +
    '<div class="mg-note">Визуальная новелла-детектив: читай китайские улики, выбирай перевод, собирай доказательства и назови преступника. Ошибки отнимают ♥.</div>' +
    '<div class="gz-cards">';
  for(var i = 0; i < DET_CASES.length; i++){
    var c = DET_CASES[i], aw = awards(st, 'det_' + c.id), rec = (st.rec && st.rec['det_' + c.id]) || 0;
    h += '<button class="gz-card" data-dt-case="' + i + '"><span class="gz-ico">' + c.ico + '</span>' +
      '<b>' + esc(c.title) + '</b><small>' + esc(c.sub) + '</small>' +
      '<em>' + (aw ? '✅ Дело раскрыто' + (rec ? ' · 🏆 лучший счёт: ' + rec : '') : '🔍 Дело не раскрыто') + '</em></button>';
  }
  h += '</div>';
  body.innerHTML = h;
}
function detStart(ci){
  stopDet();
  var body = document.getElementById('detBody');
  if(!body) return;
  var c = DET_CASES[ci];
  if(!c){ renderDetMenu(); return; }
  var ords = [], pi;
  for(pi = 0; pi < c.places.length; pi++) ords.push(shuffle(c.places[pi].opts.map(function(_, oi){ return oi; })));
  DT = {ci:ci, hearts:3, maxHearts:3, mistakes:0, score:0, ok:0, bad:0, phase:'invest', place:-1,
        done:[false, false, false, false], over:false, lock:false, answered:false, suspect:null, timer:0,
        ords:ords, whyOrd:shuffle(c.why.map(function(_, oi){ return oi; }))};
  body.innerHTML =
    '<div class="mg-head"><button class="icon-btn" data-dt="list">←</button>' +
    '<div class="mg-title">🕵️ ' + esc(c.title) + '</div>' +
    '<div class="mg-stat"><span id="dtLives"></span> · 🔍 <b id="dtClues">0/' + c.places.length + '</b></div></div>' +
    '<div id="detStage"></div>' +
    '<div class="mg-fin" id="detFin" style="display:none"></div>';
  detPaint();
}
function stopDet(){
  if(DT){ DT.over = true; if(DT.timer){ clearTimeout(DT.timer); DT.timer = 0; } }
  DT = null;
}
function detPaintStat(){
  if(!DT) return;
  var c = DET_CASES[DT.ci], lv = document.getElementById('dtLives'), cl = document.getElementById('dtClues');
  if(lv) lv.innerHTML = '<span class="fg-hearts' + (DT.hearts <= 1 ? ' fg-low' : '') + '">' + livesTxt(DT.hearts, DT.maxHearts) + '</span>';
  if(cl){
    var n = 0;
    for(var i = 0; i < DT.done.length; i++) if(DT.done[i]) n++;
    cl.textContent = n + '/' + c.places.length;
  }
}
function detPaint(){
  if(!DT) return;
  var c = DET_CASES[DT.ci], stage = document.getElementById('detStage');
  if(!stage) return;
  detPaintStat();
  if(DT.phase === 'invest' && DT.place >= 0){
    detPaintClue();
    return;
  }
  var h = '', i;
  if(DT.phase === 'invest'){
    var allDone = true, doneN = 0;
    for(i = 0; i < DT.done.length; i++){ if(DT.done[i]) doneN++; else allDone = false; }
    h += '<div class="det-hero"><div class="det-scene" id="detScene">' + c.scene + '</div>' +
      '<div class="det-hero-info"><div class="det-title">' + esc(c.title) + '</div>' +
      '<div class="det-sub">' + esc(c.sub) + '</div><div class="det-intro">' + esc(c.intro) + '</div></div></div>';
    h += '<div class="det-h">🔍 Места осмотра <span>' + doneN + ' из ' + c.places.length + '</span></div><div class="det-places">';
    for(i = 0; i < c.places.length; i++){
      var pl = c.places[i];
      h += '<button class="det-place' + (DT.done[i] ? ' done' : '') + '" data-dt-place="' + i + '">' +
        '<span class="det-place-emoji">' + pl.emoji + '</span><b>' + esc(pl.name) + '</b>' +
        '<em>' + (DT.done[i] ? '✓ улика собрана' : 'осмотреть') + '</em></button>';
    }
    h += '</div>';
    if(doneN > 0){
      h += '<div class="det-h">📒 Блокнот сыщика</div><div class="det-ev">';
      for(i = 0; i < c.places.length; i++){
        if(!DT.done[i]) continue;
        h += '<div class="det-evi"><span>' + c.places[i].emoji + '</span><div><b>' + esc(c.places[i].name) + '</b>' +
          '<small>' + esc(c.places[i].ev) + '</small></div></div>';
      }
      h += '</div>';
    }
    if(allDone){
      h += '<button class="btn det-accuse" data-dt="accuse">⚖️ Назвать преступника</button>';
    }else if(!doneN){
      h += '<div class="mg-note">Начни с любого места: прочитай улику по-китайски и выбери, что она значит.</div>';
    }
  }else if(DT.phase === 'accuse'){
    h += '<div class="det-h">⚖️ Кто это сделал? <span>выбери подозреваемого</span></div><div class="det-susps">';
    for(i = 0; i < c.suspects.length; i++){
      var s = c.suspects[i];
      h += '<button class="det-susp" data-dt-susp="' + s.id + '"><span class="det-susp-emoji">' + s.emoji + '</span>' +
        '<span class="det-susp-info"><b>' + esc(s.zh) + '</b> <i>' + esc(s.py) + '</i>' +
        '<small>' + esc(s.ru) + ' · ' + esc(s.bio) + '</small></span></button>';
    }
    h += '</div><div class="det-note">Улик собрано: ' + c.places.length + '. Выбирай внимательно: ошибка отнимет ♥.</div>';
  }else if(DT.phase === 'why'){
    var sus = null;
    for(i = 0; i < c.suspects.length; i++) if(c.suspects[i].id === DT.suspect) sus = c.suspects[i];
    h += '<div class="det-hero det-hero-sus"><div class="det-scene">' + (sus ? sus.emoji : '❓') + '</div>' +
      '<div class="det-hero-info"><div class="det-title">' + (sus ? esc(sus.zh) + ' <i>' + esc(sus.py) + '</i>' : '') + '</div>' +
      '<div class="det-sub">' + (sus ? esc(sus.ru) : '') + '</div>' +
      '<div class="det-intro">' + esc(c.whyQ) + '</div></div></div><div class="det-opts" id="detWhyOpts">';
    var word = (DT.whyOrd && DT.whyOrd.length === c.why.length) ? DT.whyOrd : c.why.map(function(_, k){ return k; });
    for(i = 0; i < word.length; i++){
      h += '<button class="det-opt" data-dt-why="' + word[i] + '">' + esc(c.why[word[i]].t) + '</button>';
    }
    h += '</div><div class="det-toast" id="detToast"></div>';
  }
  stage.innerHTML = h;
  if(DT.phase === 'invest'){ var sc = document.getElementById('detScene'); if(sc) sc.className = 'det-scene'; }
}
function detPaintClue(){
  var c = DET_CASES[DT.ci], i = DT.place, pl = c.places[i], stage = document.getElementById('detStage');
  if(!stage || !pl) return;
  var h = '<div class="det-clue">' +
    '<div class="det-clue-head"><span class="det-place-emoji">' + pl.emoji + '</span><b>' + esc(pl.name) + '</b>' +
      '<button class="dlg-snd" data-dt="say" aria-label="повторить">🔊</button></div>' +
    '<div class="det-zh">' + esc(pl.zh) + '</div><div class="det-py">' + esc(pl.py) + '</div>' +
    (DT.showTr ? '<div class="det-ru">' + esc(pl.ru) + '</div>' : '') +
    '<div class="det-q">' + esc(pl.q || 'Что это значит?') + '</div>' +
    '<div class="det-opts">';
  var ord = (DT.ords && DT.ords[i]) || pl.opts.map(function(_, k){ return k; });
  for(var oiPos = 0; oiPos < ord.length; oiPos++){
    h += '<button class="det-opt" data-dt-opt="' + ord[oiPos] + '">' + esc(pl.opts[ord[oiPos]].t) + '</button>';
  }
  h += '</div><div class="det-toast" id="detToast">Нажми 🔊, чтобы услышать улику.</div>' +
    '<div class="det-backrow"><button class="btn det-back" data-dt="places">← К местам осмотра</button></div></div>';
  stage.innerHTML = h;
  A.speak(pl.zh, 'cn');
}
function detOpenPlace(i){
  if(!DT || DT.over || DT.phase !== 'invest') return;
  var c = DET_CASES[DT.ci];
  if(i < 0 || i >= c.places.length) return;
  if(DT.done[i]){
    DT.place = -1; DT.showTr = false; detPaint(); return;
  }
  DT.place = i; DT.showTr = false; DT.answered = false; DT.lock = false;
  detPaint();
}
function detClueSound(){
  if(!DT || DT.over) return;
  var c = DET_CASES[DT.ci];
  if(DT.phase === 'invest' && DT.place >= 0){ A.speak(c.places[DT.place].zh, 'cn'); return; }
  if(DT.phase === 'invest' && DT.place < 0 && DT.done.length){
    for(var i = 0; i < DT.done.length; i++) if(DT.done[i]) A.speak(c.places[i].zh, 'cn');
  }
}
function detClickOpt(oi){
  if(!DT || DT.over || DT.phase !== 'invest' || DT.place < 0 || DT.lock) return;
  var c = DET_CASES[DT.ci], pi = DT.place, pl = c.places[pi], o = pl.opts[oi];
  if(!o) return;
  var btn = document.querySelector('#detStage [data-dt-opt="' + oi + '"]');
  var w = wordByText(pl.w);
  var toast = document.getElementById('detToast');
  if(o.ok){
    DT.lock = true; DT.done[pi] = true;
    var gain = DT.mistakesPlace ? 5 : 20;
    DT.mistakesPlace = false;
    DT.score += gain; DT.ok++;
    if(w) learnHit('cn', w, 'det', true);
    if(btn) btn.className = 'det-opt ok';
    var all = document.querySelectorAll('#detStage .det-opt');
    for(var k = 0; k < all.length; k++) all[k].disabled = true;
    if(toast){ toast.className = 'det-toast show ok'; toast.innerHTML = '✓ Улика в блокноте! +' + gain + ' · ' + esc(pl.ru); }
    blip(true);
    detPaintStat();
    var self = DT;
    DT.timer = setTimeout(function(){
      if(DT !== self || self.over) return;
      self.timer = 0; self.lock = false; self.place = -1; self.mistakesPlace = false;
      detPaint();
    }, 1300);
  }else{
    DT.hearts--; DT.bad++; DT.mistakes++; DT.mistakesPlace = true;
    if(w){ learnHit('cn', w, 'det', false); markWeak(w.n, wChars(w), 'det'); }
    if(btn){ btn.className = 'det-opt bad'; btn.disabled = true; }
    blip(false);
    // подсказка: перевод улики и пиньинь уже видны; отметим, что осталось попробовать
    DT.showTr = true;
    var ruEl = document.querySelector('#detStage .det-ru');
    if(!ruEl){
      var pyEl = document.querySelector('#detStage .det-py');
      if(pyEl && pyEl.parentNode){
        var d = document.createElement('div'); d.className = 'det-ru'; d.textContent = pl.ru;
        pyEl.parentNode.insertBefore(d, pyEl.nextSibling);
      }
    }
    if(toast){ toast.className = 'det-toast show bad'; toast.textContent = '✗ Неверно! Прочитай улику ещё раз и выбери другой вариант.'; }
    detPaintStat();
    if(DT.hearts <= 0){
      DT.lock = true;
      var self2 = DT;
      DT.timer = setTimeout(function(){ if(DT === self2 && !self2.over) detFinish(false); }, 1100);
    }
  }
}
function detAccuse(){
  if(!DT || DT.over) return;
  DT.phase = 'accuse'; DT.place = -1; detPaint();
}
function detPickSuspect(id){
  if(!DT || DT.over || DT.phase !== 'accuse') return;
  DT.suspect = id; DT.phase = 'why'; DT.lock = false; detPaint();
}
function detClickWhy(oi){
  if(!DT || DT.over || DT.phase !== 'why' || DT.lock) return;
  var c = DET_CASES[DT.ci], o = c.why[oi];
  if(!o) return;
  var btn = document.querySelector('#detStage [data-dt-why="' + oi + '"]');
  var toast = document.getElementById('detToast');
  if(o.ok){
    DT.lock = true;
    var gain = DT.mistakesWhy ? 10 : 30;
    DT.mistakesWhy = false;
    DT.score += gain; DT.ok++;
    if(btn) btn.className = 'det-opt ok';
    var all = document.querySelectorAll('#detStage .det-opt');
    for(var k = 0; k < all.length; k++) all[k].disabled = true;
    if(toast){ toast.className = 'det-toast show ok'; toast.textContent = '✓ Точно! +' + gain; }
    blip(true);
    var self = DT;
    DT.timer = setTimeout(function(){ if(DT === self && !self.over) detFinish(true); }, 700);
  }else{
    DT.hearts--; DT.bad++; DT.mistakes++; DT.mistakesWhy = true;
    if(btn){ btn.className = 'det-opt bad'; btn.disabled = true; }
    blip(false);
    if(toast){ toast.className = 'det-toast show bad'; toast.textContent = '✗ Это не доказывает вину. Попробуй ещё раз!'; }
    detPaintStat();
    if(DT.hearts <= 0){
      DT.lock = true;
      var self2 = DT;
      DT.timer = setTimeout(function(){ if(DT === self2 && !self2.over) detFinish(false); }, 1000);
    }
  }
}
function detFinish(win){
  if(!DT || DT.over) return;
  DT.over = true; DT.lock = true;
  if(DT.timer){ clearTimeout(DT.timer); DT.timer = 0; }
  var c = DET_CASES[DT.ci], st = loadState();
  var key = 'det_' + c.id;
  var rec = saveRec(key, DT.score, 'max');
  if(win) addAward(key, 1);
  gsAdd('det', DT.ok, DT.bad, {});
  st = loadState();
  var rank = win ? (DT.mistakes === 0 ? c.ranks[0] : (DT.mistakes <= 2 ? c.ranks[1] : c.ranks[2])) : '🕳 Дело осталось нераскрытым…';
  var sus = null, i;
  for(i = 0; i < c.suspects.length; i++) if(c.suspects[i].id === c.culprit) sus = c.suspects[i];
  var weak = weakTop(st, 4);
  var weakTxt = weak.length ? '<div class="mg-weak">🧠 Слабые места: ' + weak.map(function(x){ return esc(x.label) + ' ×' + x.n; }).join(' · ') + '</div>' : '';
  var stage = document.getElementById('detStage'); if(stage) stage.innerHTML = '';
  var fin = document.getElementById('detFin');
  if(fin){
    fin.style.display = 'block';
    fin.innerHTML = '<h3>' + (win ? '🎉 Дело раскрыто!' : '💔 Сердца закончились') + '</h3>' +
      (win ? '<div class="det-solved"><span class="det-scene">' + (sus ? sus.emoji : '🕵️') + '</span><div><b>' + (sus ? esc(sus.zh) + ' <i>' + esc(sus.py) + '</i>' : '') + '</b><small>' + (sus ? esc(sus.ru) : '') + '</small></div></div>' : '') +
      '<div class="det-rank">' + esc(rank) + '</div>' +
      '<p>⭐ Очки: <b>' + DT.score + '</b> · верных ответов: <b>' + DT.ok + '</b> · ошибок: <b>' + DT.bad + '</b>' +
      (win ? '<br>🎁 +1 награда (всего за дела: ' + detAwards(st) + ')' : '<br>Попробуй ещё раз — не теряй все сердца!') +
      '<br>🏆 Лучший счёт: <b>' + rec.best + '</b>' + (rec.isRec ? ' — новый!' : '') + '</p>' +
      (win ? '<div class="det-sol">' + esc(c.solution) + '</div>' : '') + weakTxt +
      '<div class="row2"><button class="btn know" data-dt="again">Ещё раз</button>' +
      '<button class="btn" data-dt="list">К делам</button>' +
      '<button class="btn" data-go="scr-games">В меню</button></div>';
  }
  fanfare();
}

/* ================= КАРТОЧКИ-БОССЫ =================
   Интервальные повторения как рейд: колода из 10 карточек (сначала «к повторению
   сегодня», потом новые/слабые), у босса 100 HP (верный ответ = −10), у игрока 3 ♥.
   Верный ответ: коробка 0→1→2→3→4→5, повтор через 1/3/7/14/30 дней; ошибка: коробка 0,
   повтор сегодня. Состояние — st.srs[lang][n] = {box, due, ok, bad, last}. */
/* v22: 8 боссов — HSK 1..HSK 6, HSK 7–9 и «Счётные слова».
   id 1..6 сохранены (награды boss1..boss6 не теряются), добавлены id 7 и 8. */
var BOSSES = [
  {id:1, emoji:'🐼', name:'Панда-стажёр', sub:'HSK 1', lv:'h1'},
  {id:2, emoji:'🐯', name:'Тигр-хозяин', sub:'HSK 1–2', lv:'h2'},
  {id:3, emoji:'🦊', name:'Лис-хитрюга', sub:'HSK 1–3', lv:'h3'},
  {id:4, emoji:'🐉', name:'Дракон-страж', sub:'HSK 1–4', lv:'h4'},
  {id:5, emoji:'🦁', name:'Лев-владыка', sub:'HSK 1–5', lv:'h5'},
  {id:6, emoji:'👹', name:'Король демонов', sub:'HSK 1–6', lv:'h6'},
  {id:7, emoji:'🦅', name:'Орёл-небожитель', sub:'HSK 7–9', lv:'h79'},
  {id:8, emoji:'🦉', name:'Сова-счетовод', sub:'Счётные слова', lv:'cw'}
];
var BOSS_IVL = [0, 1, 3, 7, 14, 30];
var BOSS_CARDS = 10, BOSS_HP = 100, BOSS_LIVES = 3;
var BS = null, bossPoolCache = {};
function bossAddDays(ds, n){
  var p = String(ds).split('-');
  var d = new Date(+p[0], (+p[1]) - 1, +p[2]);
  d.setDate(d.getDate() + n);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function bossPool(lang, lv){
  var key = lang + lv;
  if(bossPoolCache[key]) return bossPoolCache[key];
  var raw = [], out = [], i;
  try{ raw = hskPool(lv); }catch(e){ raw = []; }
  for(i = 0; i < raw.length; i++){
    var w = raw[i]; if(!w || !w.r) continue;
    var info = learnInfo(lang, w);
    if(!info.text) continue;
    out.push({w:w, info:info});
  }
  return (bossPoolCache[key] = out);
}
function bossGetSrs(lang){
  var st = loadState();
  return (st.srs && st.srs[lang]) || {};
}
function bossSetSrs(lang, n, ok){
  var st = loadState(), today = A.today();
  st.srs = st.srs || {};
  var m = st.srs[lang] || (st.srs[lang] = {});
  var e = m[n] || {box:0, due:today, ok:0, bad:0};
  if(ok){
    var nb = Math.min(BOSS_IVL.length - 1, (e.box || 0) + 1);
    e.box = nb; e.due = bossAddDays(today, BOSS_IVL[nb]); e.ok = (e.ok || 0) + 1;
  }else{
    e.box = 0; e.due = today; e.bad = (e.bad || 0) + 1;
  }
  e.last = today;
  m[n] = e;
  saveState(st);
}
function bossDueCount(lang, lv){
  var pool = bossPool(lang, lv), srs = bossGetSrs(lang), t = A.today(), n = 0;
  for(var i = 0; i < pool.length; i++){
    var e = srs[pool[i].w.n];
    if(e && e.due && e.due <= t) n++;
  }
  return n;
}
function bossDeck(lang, lv){
  var pool = bossPool(lang, lv), srs = bossGetSrs(lang), t = A.today();
  var due = [], fresh = [], rest = [], i;
  for(i = 0; i < pool.length; i++){
    var it = pool[i], e = srs[it.w.n];
    if(!e) fresh.push(it);
    else if(e.due && e.due <= t) due.push(it);
    else rest.push(it);
  }
  function cmp(a, b){
    var ea = srs[a.w.n], eb = srs[b.w.n];
    if(ea.due !== eb.due) return ea.due < eb.due ? -1 : 1;
    return (eb.bad || 0) - (ea.bad || 0);
  }
  due.sort(cmp); rest.sort(cmp);
  fresh = shuffle(fresh);
  var deck = due.slice(0, BOSS_CARDS);
  for(i = 0; i < fresh.length && deck.length < BOSS_CARDS; i++) deck.push(fresh[i]);
  for(i = 0; i < rest.length && deck.length < BOSS_CARDS; i++) deck.push(rest[i]);
  return shuffle(deck.slice(0, BOSS_CARDS));
}
function startBoss(){
  stopBoss();
  var body = document.getElementById('bossBody');
  if(!body) return;
  var st0 = loadState(), lang = st0.bsLang;
  if(lang !== 'ja' && lang !== 'ko') lang = 'cn';
  BS = {lang:lang, menu:true, over:false, timer:0, bossIdx:null, fin:false};
  body.innerHTML =
    '<div class="mg-head" id="bsTop"><button class="icon-btn" data-go="scr-games">←</button>' +
    '<div class="mg-title">👹 Карточки-боссы</div>' +
    '<div class="mg-stat">⚔️ побед: <b id="bsWins">0</b></div></div>' +
    '<div class="bs-menu" id="bsMenu"></div>' +
    '<div id="bsArena"></div>' +
    '<div class="mg-fin" id="bsFin" style="display:none"></div>';
  bossMenuPaint();
}
function stopBoss(){
  if(BS && BS.timer){ clearTimeout(BS.timer); BS.timer = 0; }
  if(BS) BS.over = true;
  BS = null;
}
function bossMenuPaint(){
  if(!BS) return;
  var el = document.getElementById('bsMenu');
  if(!el) return;
  el.style.display = '';
  var topH = document.getElementById('bsTop'); if(topH) topH.style.display = '';
  var ar = document.getElementById('bsArena'); if(ar) ar.innerHTML = '';
  var fin = document.getElementById('bsFin'); if(fin) fin.style.display = 'none';
  var st = loadState(), rec = (st.rec && st.rec.boss) || 0, h = '', i, wins = 0;
  for(i = 0; i < BOSSES.length; i++){ if(awards(st, 'boss' + BOSSES[i].id)) wins++; }
  var wl = document.getElementById('bsWins'); if(wl) wl.textContent = wins + '/' + BOSSES.length;
  var ls = [['cn', '🇨🇳 Китайский'], ['ja', '🇯🇵 Японский'], ['ko', '🇰🇷 Корейский']];
  h += '<div class="bs-langs">';
  for(i = 0; i < ls.length; i++){
    h += '<button class="bs-lang' + (ls[i][0] === BS.lang ? ' on' : '') + '" data-bs-lang="' + ls[i][0] + '">' + ls[i][1] + '</button>';
  }
  h += '</div><div class="mg-note">Интервальные повторения в формате рейда: каждая карточка — удар по боссу (−10 HP), ошибка отнимает ♥ и возвращает карточку в конец колоды. ' +
    'Верные ответы откладывают повтор слова на 1 → 3 → 7 → 14 → 30 дней. Слово в карточке озвучивается автоматически — кнопка 🔊 повторит его. Рекорд: <b>' + rec + '</b> очков.</div><div class="gz-cards">';
  for(i = 0; i < BOSSES.length; i++){
    var b = BOSSES[i], aw = awards(st, 'boss' + b.id), due = 0;
    try{ due = bossDueCount(BS.lang, b.lv); }catch(e){}
    h += '<button class="gz-card bs-bcard" data-bs-fight="' + i + '"><span class="gz-ico">' + b.emoji + '</span>' +
      '<b>' + esc(b.name) + ' <small class="bs-lv">' + esc(b.sub) + '</small></b>' +
      '<small>HP ' + BOSS_HP + ' · карточек в рейде: ' + BOSS_CARDS + ' · к повторению сегодня: <b>' + due + '</b></small>' +
      '<em>' + (aw ? '⚔️ побеждён ×' + aw : '🛡 ещё не побеждён') + '</em></button>';
  }
  h += '</div>';
  el.innerHTML = h;
}
function bossSpeak(){
  if(!BS || BS.over || !BS.cur) return;
  A.speak(BS.cur.it.info.text, BS.lang);
}
/* слово карточки для подсказки/фидбека: иероглифы + пиньинь/чтение + перевод */
function bossWordLabel(it){
  var inf = it.info;
  return esc(inf.text) + (inf.rd ? ' <span class="bs-toast-py">' + esc(inf.rd) + '</span>' : '') + ' — ' + esc(shortTr(it.w.r));
}
function bossOptKey(it, type){
  return type === 'cn' ? ('t:' + it.info.text) : ('r:' + shortTr(it.w.r));
}
function bossPaintStat(){
  if(!BS) return;
  var lv = document.getElementById('bsLives'), sc = document.getElementById('bsScore'), cb = document.getElementById('bsCombo');
  if(lv) lv.innerHTML = '<span class="fg-hearts' + (BS.hearts <= 1 ? ' fg-low' : '') + '">' + livesTxt(BS.hearts, BS.maxHearts) + '</span>';
  if(sc) sc.textContent = BS.score;
  if(cb) cb.textContent = '×' + BS.combo;
  var fl = document.getElementById('bsFightLang');
  if(fl) fl.textContent = BS.lang === 'cn' ? '🇨🇳 中文' : (BS.lang === 'ja' ? '🇯🇵 日本語' : '🇰🇷 한국어');
}
function bossPaintBoss(hit){
  if(!BS) return;
  var fill = document.getElementById('bsHpFill'), txt = document.getElementById('bsHpTxt');
  var pct = Math.max(0, Math.round(100 * BS.hp / BS.maxHp));
  if(fill){ fill.style.width = pct + '%'; fill.className = BS.hp <= 30 ? 'bs-rage-fill' : ''; }
  if(txt) txt.textContent = 'HP ' + BS.hp + ' / ' + BS.maxHp;
  var box = document.getElementById('bsBossBox'), sub = document.getElementById('bsBossSub');
  if(box) box.className = 'bs-boss' + (BS.hp <= 30 && BS.hp > 0 ? ' bs-rage' : '') + (hit === false ? ' bs-hitme' : (hit === true ? ' bs-hurt' : ''));
  if(sub) sub.textContent = BS.hp <= 0 ? 'Повержен!' : (BS.hp <= 30 ? '😡 Босс в ярости! Ещё немного!' : (BS.hearts <= 1 ? 'Осторожно! Осталось одно сердце.' : 'Спокойно смотрит на тебя…'));
}
function bossFight(bi){
  if(!BS) return;
  var b = BOSSES[bi]; if(!b) return;
  if(BS.timer){ clearTimeout(BS.timer); BS.timer = 0; }
  var lang = BS.lang, pool = bossPool(lang, b.lv);
  var menu = document.getElementById('bsMenu'); if(menu) menu.style.display = 'none';
  var topH = document.getElementById('bsTop'); if(topH) topH.style.display = 'none';
  var fin = document.getElementById('bsFin'); if(fin) fin.style.display = 'none';
  var ar = document.getElementById('bsArena'); if(!ar) return;
  if(pool.length < 4){
    ar.innerHTML = '<div class="mg-note">Недостаточно слов для этого босса.</div>';
    return;
  }
  var deck = bossDeck(lang, b.lv);
  BS.menu = false; BS.bossIdx = bi; BS.boss = b; BS.deck = deck; BS.queue = deck.slice();
  BS.hp = BOSS_HP; BS.maxHp = BOSS_HP; BS.hearts = BOSS_LIVES; BS.maxHearts = BOSS_LIVES;
  BS.combo = 0; BS.bestCombo = 0; BS.ok = 0; BS.bad = 0; BS.score = 0; BS.graded = {}; BS.lock = true;
  BS.over = false; BS.fin = false; BS.cur = null;
  ar.innerHTML =
    '<div class="mg-head"><button class="icon-btn" data-bs="menu">←</button>' +
    '<div class="mg-title">' + b.emoji + ' ' + esc(b.name) + '</div>' +
    '<div class="mg-stat"><span id="bsLives"></span> · ⭐ <b id="bsScore">0</b></div></div>' +
    '<div class="bs-boss" id="bsBossBox"><div class="bs-boss-emoji" id="bsBossEmoji">' + b.emoji + '</div>' +
      '<div class="bs-boss-info"><div class="bs-boss-name">' + esc(b.name) + ' <small>' + esc(b.sub) + '</small></div>' +
      '<div class="bs-hpbar"><i id="bsHpFill" style="width:100%"></i><b id="bsHpTxt">HP ' + BOSS_HP + ' / ' + BOSS_HP + '</b></div>' +
      '<div class="bs-boss-sub" id="bsBossSub">Спокойно смотрит на тебя…</div></div></div>' +
    '<div class="bs-strip"><span>Комбо: <b id="bsCombo">×0</b></span><span>Ответов: <b id="bsCardNo">1</b></span><span id="bsFightLang"></span></div>' +
    '<div class="bs-card" id="bsCard"></div>' +
    '<div class="bs-toast" id="bsToast"></div>';
  bossPaintStat();
  bossPaintBoss();
  bossNextCard();
}
function bossNextCard(){
  if(!BS || BS.over) return;
  if(BS.hp <= 0){ bossFinish(true); return; }
  if(BS.hearts <= 0){ bossFinish(false); return; }
  if(!BS.queue.length){ bossFinish(true); return; }
  var card = document.getElementById('bsCard');
  if(!card) return;
  var it = BS.queue[0], lang = BS.lang, info = it.info, w = it.w;
  var types = ['ru', 'cn', 'au'];
  var type = types[(BS.ok + BS.bad) % 3];
  var pool = bossPool(lang, BS.boss.lv);
  var opts = [{it:it, ok:true}], seen = {}, guard = 0;
  seen[bossOptKey(it, type)] = 1;
  while(opts.length < 4 && guard < 500){
    guard++;
    var c = pool[Math.floor(Math.random() * pool.length)];
    if(c.w.n === w.n) continue;
    var kk = bossOptKey(c, type);
    if(seen[kk]) continue;
    seen[kk] = 1; opts.push({it:c, ok:false});
  }
  opts = shuffle(opts);
  var correct = 0, i;
  for(i = 0; i < opts.length; i++) if(opts[i].ok) correct = i;
  BS.cur = {it:it, type:type, answered:false, opts:opts, correct:correct};
  var h = '';
  if(type === 'ru'){
    h += '<div class="bs-qtype">Как переводится это слово?</div>' +
      '<div class="bs-prompt"><div class="bs-zh">' + esc(info.text) + '</div>' +
      '<div class="bs-pyrow"><span class="bs-py">' + esc(info.rd) + '</span>' +
      '<button class="bs-say" data-bs="say" aria-label="повторить слово" title="повторить слово">🔊</button></div></div>';
  }else if(type === 'cn'){
    h += '<div class="bs-qtype">' + (lang === 'cn' ? 'Выбери иероглифы для перевода:' : 'Выбери слово для перевода:') + '</div>' +
      '<div class="bs-prompt"><div class="bs-ru">' + esc(shortTr(w.r)) + '</div></div>';
  }else{
    h += '<div class="bs-qtype">🎧 Слушай и выбери перевод</div>' +
      '<div class="bs-prompt"><button class="bs-play" data-bs="say" aria-label="повторить">🔊</button>' +
      '<div class="bs-audio-hint">Нажми, чтобы повторить слово</div></div>';
  }
  h += '<div class="bs-opts">';
  for(i = 0; i < opts.length; i++){
    var o = opts[i].it, oi = o.info;
    if(type === 'cn'){
      h += '<button class="bs-opt" data-bs-opt="' + i + '"><span class="bs-opt-zh">' + esc(oi.text) + '</span><span class="bs-opt-py">' + esc(oi.rd) + '</span></button>';
    }else if(type === 'au'){
      // аудио-вопрос: к русскому переводу добавляем иероглифы и пиньинь — так слово лучше запоминается
      h += '<button class="bs-opt bs-opt-audio" data-bs-opt="' + i + '"><span class="bs-opt-zh">' + esc(oi.text) + '</span><span class="bs-opt-py">' + esc(oi.rd) + '</span><span class="bs-opt-ru">' + esc(shortTr(o.w.r)) + '</span></button>';
    }else{
      h += '<button class="bs-opt" data-bs-opt="' + i + '"><span class="bs-opt-ru">' + esc(shortTr(o.w.r)) + '</span></button>';
    }
  }
  h += '</div>';
  card.innerHTML = h;
  var cno = document.getElementById('bsCardNo');
  if(cno) cno.textContent = String(BS.ok + BS.bad + 1);
  BS.lock = false;
  // озвучка: слово звучит сразу, как только карточка появилась (кроме перевода ru→слово, где ответ озвучивается после выбора)
  if(type === 'au' || type === 'ru') bossSpeak();
}
function bossAnswer(oi){
  if(!BS || BS.over || BS.lock || BS.fin || !BS.cur || BS.cur.answered) return;
  var cur = BS.cur, o = cur.opts[oi];
  if(!o) return;
  BS.lock = true; cur.answered = true;
  var it = cur.it, w = it.w, lang = BS.lang, ok = !!o.ok;
  var btns = document.querySelectorAll('#bsCard .bs-opt'), i;
  for(i = 0; i < btns.length; i++){
    btns[i].disabled = true;
    if(i === cur.correct){
      btns[i].className = 'bs-opt' + (cur.type === 'au' ? ' bs-opt-audio' : '') + ' bs-ok';
      // в вопросе «слово → перевод» показываем иероглифы и пиньинь прямо в верном варианте
      if(cur.type === 'ru'){
        btns[i].innerHTML += '<span class="bs-opt-py bs-opt-word">' + esc(it.info.text) + ' ' + esc(it.info.rd) + '</span>';
      }
    }
    else if(i === oi) btns[i].className = 'bs-opt' + (cur.type === 'au' ? ' bs-opt-audio' : '') + ' bs-bad';
  }
  var toast = document.getElementById('bsToast');
  if(ok){
    BS.hp = Math.max(0, BS.hp - 10); BS.ok++; BS.combo++;
    if(BS.combo > BS.bestCombo) BS.bestCombo = BS.combo;
    BS.score += 10 + Math.min(20, (BS.combo - 1) * 2);
    learnHit(lang, w, 'boss', true);
    if(!BS.graded[w.n]){ BS.graded[w.n] = 1; bossSetSrs(lang, w.n, true); }
    if(toast) toast.innerHTML = '<span class="ok">✓ ' + bossWordLabel(it) + ' · −10 HP' + (BS.combo > 1 ? ' · комбо ×' + BS.combo : '') + '</span>';
    blip(true);
  }else{
    BS.hearts--; BS.bad++; BS.combo = 0;
    learnHit(lang, w, 'boss', false); markWeak(w.n, it.info.text, 'boss');
    if(!BS.graded[w.n]){ BS.graded[w.n] = 1; bossSetSrs(lang, w.n, false); }
    if(toast) toast.innerHTML = '<span class="bad">✗ ' + bossWordLabel(it) + ' · босс контратакует!</span>';
    blip(false);
  }
  // озвучка ответа после выбора — слово звучит в любом типе вопроса
  A.speak(it.info.text, lang);
  BS.queue.shift();
  if(!ok) BS.queue.push(it);
  bossPaintStat();
  bossPaintBoss(ok);
  var self = BS;
  BS.timer = setTimeout(function(){
    if(BS !== self || self.over) return;
    self.timer = 0; self.lock = false;
    if(self.hp <= 0) bossFinish(true);
    else if(self.hearts <= 0) bossFinish(false);
    else bossNextCard();
  }, ok ? 850 : 1500);
}
function bossFinish(win){
  if(!BS || BS.fin) return;
  BS.fin = true; BS.over = true; BS.lock = true;
  if(BS.timer){ clearTimeout(BS.timer); BS.timer = 0; }
  var b = BS.boss, st = loadState();
  var rec = saveRec('boss', BS.score, 'max');
  if(win) addAward('boss' + b.id, 1);
  gsAdd('boss', BS.ok, BS.bad, {best: rec.best});
  st = loadState();
  var card = document.getElementById('bsCard'); if(card) card.innerHTML = '';
  var toast = document.getElementById('bsToast'); if(toast) toast.innerHTML = '';
  var weak = weakTop(st, 4);
  var weakTxt = weak.length ? '<div class="mg-weak">🧠 Слабые места: ' + weak.map(function(x){ return esc(x.label) + ' ×' + x.n; }).join(' · ') + '</div>' : '';
  var fin = document.getElementById('bsFin');
  if(fin){
    fin.style.display = 'block';
    fin.innerHTML = '<h3>' + (win ? '⚔️ ' + esc(b.name) + ' побеждён!' : '💀 ' + esc(b.name) + ' оказался сильнее') + '</h3>' +
      '<p>' + (win ? '🎁 +1 победа над боссом (всего побед над ним: ' + awards(st, 'boss' + b.id) + ')' : 'Карточки, где ты ошибся, вернутся в повтор сегодня. Попробуй ещё раз!') +
      '<br>⭐ Очки: <b>' + BS.score + '</b> · верных ответов: <b>' + BS.ok + '</b> · ошибок: <b>' + BS.bad + '</b> · лучшее комбо: <b>×' + BS.bestCombo + '</b>' +
      '<br>🏆 Рекорд очков: <b>' + rec.best + '</b>' + (rec.isRec ? ' — новый!' : '') + '</p>' + weakTxt +
      '<div class="row2"><button class="btn know" data-bs="again">Ещё бой</button>' +
      '<button class="btn" data-bs="menu">К боссам</button>' +
      '<button class="btn" data-go="scr-games">В меню</button></div>';
  }
  if(win) fanfare(); else blip(false);
}

/* ================= АУДИРОВАНИЕ-РЕАКЦИЯ =================
   Звучит китайское слово — на 3 дверях крупно написаны иероглифы, пиньинь и перевод,
   нужно быстро открыть нужную дверь. v22: 8 уровней сложности — HSK 1..HSK 6,
   HSK 7–9 (все уровни) и «Счётные слова»; выбор хранится в st.erDiff (ключ h1..h79/cw,
   старые 0/1/2 мигрируют в h2/h4/h6).
   Галочки «что показывать на дверях» (иероглифы/пиньинь/перевод) хранятся в st.erShow.
   Верный ответ: 50 + до 100 очков за скорость + бонус за комбо; ошибка/таймаут: −♥.
   Каждые 5 верных ответов — новый уровень (таймер короче).
   За каждые 8 верных дверей за партию — награда. */
var ER = null;
var ER_DOORS = 3, ER_START_LIVES = 3, ER_AWARD_STEP = 8;
var ER_DIFFS = HSK_DIFFS;
function erNow(){ return (window.performance && window.performance.now) ? window.performance.now() : Date.now(); }
function earDiff(d){ return hskDiffKey(d); }
/* что показывать на дверях (st.erShow): иероглифы, пиньинь, перевод; хотя бы одно должно остаться */
var ER_SHOW_DEF = {zh:true, py:true, ru:true};
function earShow(raw){
  var r = (raw && typeof raw === 'object') ? raw : {};
  var o = {zh: r.zh !== false, py: r.py !== false, ru: r.ru !== false};
  if(!o.zh && !o.py && !o.ru) o = {zh:true, py:true, ru:true};
  return o;
}
function earVisKey(w, sh){
  return (sh.zh ? wChars(w) : '') + '|' + (sh.py ? (w.p || '') : '') + '|' + (sh.ru ? earOptLabel(w) : '');
}
/* пул слов для выбранной сложности: ключ ('h1'..'h79','cw') или индекс 0..7.
   h1..h6 — кумулятивно по стандарту HSK 3.0, h79 — все уровни, cw — только счётные слова. */
function earPoolFor(diff){
  var idx = 0, key;
  if(typeof diff === 'string' && HSK_DIFF_MAP[diff]) idx = hskDiffIndex(diff);
  else {
    idx = +diff;
    if(isNaN(idx) || idx < 0 || idx >= HSK_DIFFS.length) idx = 0;
    idx = Math.floor(idx);
  }
  key = HSK_DIFFS[idx].key;
  earPoolFor.c = earPoolFor.c || {};
  if(earPoolFor.c[key]) return earPoolFor.c[key];
  var raw = [], out = [], seen = {}, i;
  try{ raw = hskPool(key); }catch(e){ raw = []; }
  for(i = 0; i < raw.length; i++){
    var w = raw[i];
    if(!w || !w.h || !w.p || !w.r) continue;
    var s = wChars(w);
    if(!s || seen[s]) continue;
    seen[s] = 1;
    out.push(w);
  }
  if(!out.length && idx > 0) return earPoolFor(idx - 1);
  return (earPoolFor.c[key] = out);
}
function earTimeLimit(lvl){ return Math.max(3600, 7000 - (lvl - 1) * 420); }
function startEar(){
  stopEar();
  var body = document.getElementById('earBody');
  if(!body) return;
  var st0 = loadState(), rec = (st0.rec && st0.rec.ear) || 0;
  ER = {stage:'intro', diff:earDiff(st0.erDiff), show:earShow(st0.erShow), score:0, hearts:ER_START_LIVES, maxHearts:ER_START_LIVES, ok:0, bad:0, lvl:1, combo:0, bestCombo:0,
        used:{}, q:null, lock:true, over:false, fin:false, raf:0, timer:0, rec:rec};
  body.innerHTML =
    '<div class="mg-head"><button class="icon-btn" data-go="scr-games">←</button>' +
    '<div class="mg-title">👂 Аудирование-реакция</div>' +
    '<div class="mg-stat"><span id="erLives"></span> · ⭐ <b id="erScore">0</b></div></div>' +
    '<div id="erStage"></div>';
  earIntroPaint();
}
function stopEar(){
  if(ER){
    ER.over = true;
    if(ER.raf) cancelAnimationFrame(ER.raf);
    if(ER.timer) clearTimeout(ER.timer);
  }
  ER = null;
}
function earPaintStat(){
  if(!ER) return;
  var lv = document.getElementById('erLives'), sc = document.getElementById('erScore');
  if(lv) lv.innerHTML = '<span class="fg-hearts' + (ER.hearts <= 1 ? ' fg-low' : '') + '">' + livesTxt(ER.hearts, ER.maxHearts) + '</span>';
  if(sc) sc.textContent = ER.score;
}
function earIntroPaint(){
  if(!ER) return;
  var st = document.getElementById('erStage');
  if(!st) return;
  ER.stage = 'intro';
  var stt = loadState(), cur = earDiff(ER.diff), h = '', i;
  h += '<div class="er-intro"><div class="er-big">🚪 🚪 🚪</div>' +
    '<h3>Слышишь слово — успей открыть нужную дверь!</h3>' +
    '<p>На дверях крупно написаны иероглифы, пиньинь и перевод — галочками ниже можно оставить только нужное ' +
    '(например, одни иероглифы без пиньиня). Услышь слово и быстро открой дверь, где оно написано: ' +
    'чем быстрее ответ — тем больше очков (🔊 повторит слово). Ошибка или конец времени отнимают ♥ (их три). ' +
    'Каждые 5 верных ответов — новый уровень (таймер короче), за каждые 8 верных дверей — награда!</p>' +
    '<div class="er-diffs-h">Выбери сложность:</div><div class="er-diffs er-diffs-hsk">';
  for(i = 0; i < ER_DIFFS.length; i++){
    var d = ER_DIFFS[i], cnt = 0;
    try{ cnt = earPoolFor(d.key).length; }catch(e){}
    h += '<button class="er-diff' + (d.key === cur ? ' on' : '') + '" data-er-diff="' + d.key + '">' +
      '<b>' + d.ico + ' ' + d.name + '</b><small>' + d.sub + ' · ' + cnt + ' слов</small></button>';
  }
  var sh = ER.show || ER_SHOW_DEF;
  var shOpts = [['zh', '汉字', 'иероглифы'], ['py', '拼音', 'пиньинь'], ['ru', 'RU', 'перевод']];
  h += '</div><div class="er-diffs-h">Что показывать на дверях:</div><div class="er-shows">';
  for(i = 0; i < shOpts.length; i++){
    var so = shOpts[i], on = !!sh[so[0]];
    h += '<button class="er-chk' + (on ? ' on' : '') + '" data-er-show="' + so[0] + '" role="checkbox" aria-checked="' + (on ? 'true' : 'false') + '">' +
      '<span class="er-chk-top"><i class="er-chk-box">✓</i><b>' + so[1] + '</b></span><small>' + so[2] + '</small></button>';
  }
  h += '</div>' +
    '<p class="er-recz">🏆 Рекорд: <b>' + ER.rec + '</b> очков · 🎁 наград за игру: <b>' + awards(stt, 'ear') + '</b></p>' +
    '<button class="btn know er-start" data-er="start">▶ Начать</button></div>';
  st.innerHTML = h;
  earPaintStat();
  try{ window.scrollTo(0, 0); }catch(e){}
}
function earStart(){
  if(!ER) return;
  ER.score = 0; ER.hearts = ER.maxHearts; ER.ok = 0; ER.bad = 0; ER.lvl = 1; ER.combo = 0; ER.bestCombo = 0;
  ER.used = {}; ER.q = null; ER.lock = false; ER.over = false; ER.fin = false; ER.stage = 'play';
  if(ER.raf){ cancelAnimationFrame(ER.raf); ER.raf = 0; }
  if(ER.timer){ clearTimeout(ER.timer); ER.timer = 0; }
  earNext();
  try{ window.scrollTo(0, 0); }catch(e){}
}
function earPickWord(){
  var pool = earPoolFor(ER.diff);
  if(!pool.length) return null;
  var usedN = 0;
  for(var k in ER.used){ if(ER.used.hasOwnProperty(k)) usedN++; }
  if(usedN >= Math.floor(pool.length * 0.8)) ER.used = {};
  for(var t = 0; t < 250; t++){
    var w = pool[Math.floor(Math.random() * pool.length)];
    if(!w || ER.used[w.n]) continue;
    return w;
  }
  return pool[Math.floor(Math.random() * pool.length)];
}
function earOptLabel(w){ return shortTr(w.r); }
function earNext(){
  if(!ER || ER.over) return;
  if(ER.hearts <= 0){ earFinish(); return; }
  var w = earPickWord();
  if(!w){ earFinish(); return; }
  ER.used[w.n] = 1;
  ER.lvl = 1 + Math.floor(ER.ok / 5);
  var sh = ER.show || ER_SHOW_DEF;
  var pool = earPoolFor(ER.diff), used = {}, opts = [{w:w, ok:true}];
  used[earVisKey(w, sh)] = 1;
  var guard = 0;
  while(opts.length < ER_DOORS && guard < 600){
    guard++;
    var c = pool[Math.floor(Math.random() * pool.length)];
    if(!c || !c.h || !c.p || !c.r || c.n === w.n) continue;
    var lb = earVisKey(c, sh);
    if(!lb || used[lb]) continue;
    used[lb] = 1;
    opts.push({w:c, ok:false});
  }
  opts = shuffle(opts);
  var correct = 0, i;
  for(i = 0; i < opts.length; i++) if(opts[i].ok) correct = i;
  var total = earTimeLimit(ER.lvl);
  ER.q = {w:w, opts:opts, correct:correct, total:total, t0:erNow(), answered:false, timeLeft:total};
  ER.lock = false;
  var st = document.getElementById('erStage');
  if(!st) return;
  var df = hskDiffInfo(ER.diff);
  var h = '<div class="er-board">' +
    '<div class="er-top"><div class="er-lvl"><span>Ур. <b>' + ER.lvl + '</b> · ' + df.ico + ' ' + df.name + '</span><span id="erCombo">комбо ×' + ER.combo + '</span></div>' +
      '<div class="er-timebar"><i id="erTimeFill" style="width:100%"></i></div></div>' +
    '<div class="er-sound"><button class="er-play" data-er="say" aria-label="повторить">🔊</button>' +
      '<span>Слушай слово и открывай дверь</span></div>' +
    '<div class="er-doors">';
  for(i = 0; i < opts.length; i++){
    var ow = opts[i].w, oz = wChars(ow), zl = oz.length;
    var zcls = zl <= 1 ? ' er-z1' : (zl === 2 ? ' er-z2' : (zl === 3 ? ' er-z3' : ' er-z4'));
    var parts = '<span class="er-door-ico">🚪</span>';
    if(sh.zh) parts += '<span class="er-door-zh' + zcls + '">' + esc(oz) + '</span>';
    if(sh.py) parts += '<span class="er-door-py' + (sh.zh ? '' : ' er-py-big') + '">' + esc(ow.p || '') + '</span>';
    if(sh.ru) parts += '<span class="er-door-label' + ((!sh.zh && !sh.py) ? ' er-lb-big' : '') + '">' + esc(earOptLabel(ow)) + '</span>';
    h += '<button class="er-door er-c' + i + '" data-er-opt="' + i + '">' + parts +
      '<span class="er-door-res"></span></button>';
  }
  h += '</div><div class="er-toast" id="erToast">Какая дверь откроется? Слушай!</div></div>';
  st.innerHTML = h;
  A.speak(wChars(w), 'cn');
  earLoop();
}
function earWordLabel(w){
  return '<b>' + esc(wChars(w)) + '</b>' + (w.p ? ' <span class="er-wpy">' + esc(w.p) + '</span>' : '') + ' — ' + esc(shortTr(w.r));
}
function earLoop(){
  if(!ER || ER.over || !ER.q || ER.q.answered) return;
  var q = ER.q, left = Math.max(0, q.total - (erNow() - q.t0));
  q.timeLeft = left;
  var fill = document.getElementById('erTimeFill');
  if(fill){
    var pct = Math.max(0, Math.min(100, 100 * left / q.total));
    fill.style.width = pct + '%';
    fill.className = pct < 30 ? 'er-low' : (pct < 55 ? 'er-mid' : '');
  }
  if(left <= 0){ earTimeout(); return; }
  ER.raf = requestAnimationFrame(earLoop);
}
function earClickDoor(oi){
  if(!ER || ER.over || ER.lock || !ER.q || ER.q.answered) return;
  var q = ER.q, o = q.opts[oi];
  if(!o) return;
  q.answered = true;
  q.timeLeft = Math.max(0, q.total - (erNow() - q.t0));
  if(ER.raf){ cancelAnimationFrame(ER.raf); ER.raf = 0; }
  var doors = document.querySelectorAll('#erStage .er-door'), i;
  for(i = 0; i < doors.length; i++) doors[i].disabled = true;
  var btn = doors[oi], toast = document.getElementById('erToast');
  if(o.ok){
    var frac = Math.max(0, Math.min(1, q.timeLeft / q.total));
    var pts = 50 + Math.round(100 * frac);
    ER.combo++;
    if(ER.combo > ER.bestCombo) ER.bestCombo = ER.combo;
    var bonus = Math.min(40, (ER.combo - 1) * 5);
    ER.score += pts + bonus; ER.ok++;
    learnHit('cn', q.w, 'ear', true);
    if(btn){
      btn.className = 'er-door er-c' + oi + ' er-open';
      var res = btn.querySelector('.er-door-res');
      if(res) res.textContent = '✓ +' + (pts + bonus);
      var ico = btn.querySelector('.er-door-ico'); if(ico) ico.textContent = '✨';
    }
    if(toast){ toast.className = 'er-toast ok'; toast.innerHTML = '✓ ' + earWordLabel(q.w) + ' · +' + (pts + bonus) + ' очков' + (bonus ? ' (комбо +' + bonus + ')' : ''); }
    blip(true);
    earPaintStat();
    var self = ER;
    ER.timer = setTimeout(function(){
      if(ER !== self || self.over) return;
      self.timer = 0; self.lock = false; earNext();
    }, 950);
  }else{
    earWrong(oi);
  }
}
function earWrong(oi){
  if(!ER || ER.over || !ER.q) return;
  var q = ER.q;
  q.answered = true;
  if(ER.raf){ cancelAnimationFrame(ER.raf); ER.raf = 0; }
  ER.hearts--; ER.bad++; ER.combo = 0;
  learnHit('cn', q.w, 'ear', false); markWeak(q.w.n, wChars(q.w), 'ear');
  var doors = document.querySelectorAll('#erStage .er-door'), i;
  for(i = 0; i < doors.length; i++){
    doors[i].disabled = true;
    if(i === q.correct) doors[i].className = 'er-door er-c' + i + ' er-open';
    else if(i === oi) doors[i].className = 'er-door er-c' + i + ' er-bad';
  }
  var cbtn = doors[q.correct];
  if(cbtn){
    var res = cbtn.querySelector('.er-door-res');
    if(res) res.textContent = '✓ верно';
    var ico = cbtn.querySelector('.er-door-ico'); if(ico) ico.textContent = '✨';
  }
  var toast = document.getElementById('erToast');
  if(toast){ toast.className = 'er-toast bad'; toast.innerHTML = (oi < 0 ? '⏰ Время вышло! ' : '✗ Не та дверь! ') + 'Это ' + earWordLabel(q.w); }
  blip(false);
  earPaintStat();
  var self = ER;
  ER.timer = setTimeout(function(){
    if(ER !== self || self.over) return;
    self.timer = 0;
    if(self.hearts <= 0) earFinish();
    else { self.lock = false; earNext(); }
  }, 1700);
}
function earTimeout(){
  if(!ER || ER.over || !ER.q || ER.q.answered) return;
  earWrong(-1);
}
function earFinish(){
  if(!ER || ER.over) return;
  ER.over = true; ER.lock = true; ER.stage = 'fin';
  if(ER.raf){ cancelAnimationFrame(ER.raf); ER.raf = 0; }
  if(ER.timer){ clearTimeout(ER.timer); ER.timer = 0; }
  var st = loadState();
  var aw = Math.floor(ER.ok / ER_AWARD_STEP);
  if(aw > 0) addAward('ear', aw);
  var rec = saveRec('ear', ER.score, 'max');
  gsAdd('ear', ER.ok, ER.bad, {best: rec.best});
  st = loadState();
  var stage = document.getElementById('erStage');
  var weak = weakTop(st, 4);
  var weakTxt = weak.length ? '<div class="mg-weak">🧠 Слабые места: ' + weak.map(function(x){ return esc(x.label) + ' ×' + x.n; }).join(' · ') + '</div>' : '';
  var df = hskDiffInfo(ER.diff);
  if(stage){
    stage.innerHTML = '<div class="mg-fin er-fin"><h3>💔 Сердца закончились</h3>' +
      '<p>' + df.ico + ' Сложность: <b>' + df.name + '</b> (' + df.sub + ')' +
      '<br>⭐ Очки: <b>' + ER.score + '</b> · открыто дверей: <b>' + ER.ok + '</b> · ошибок: <b>' + ER.bad + '</b> · лучшее комбо: <b>×' + ER.bestCombo + '</b>' +
      '<br>' + (aw > 0 ? '🎁 Наград получено: <b>+' + aw + '</b> (за каждые ' + ER_AWARD_STEP + ' верных дверей)' : 'Открой ' + ER_AWARD_STEP + ' верных дверей за партию — получишь награду!') +
      '<br>🏆 Рекорд: <b>' + rec.best + '</b>' + (rec.isRec ? ' — новый!' : '') + '</p>' + weakTxt +
      '<div class="row2"><button class="btn know" data-er="again">Ещё раз</button>' +
      '<button class="btn" data-er="intro">Сменить сложность</button>' +
      '<button class="btn" data-go="scr-games">В меню</button></div></div>';
  }
  earPaintStat();
  fanfare();
}

/* ================= СЛОВО-ДЖЕНГА (CN) =================
   Каждый верный ответ ставит блок наверх — башня растёт (уровень = высота башни + 1).
   Ошибка или конец времени: −1 ♥ (их 3), верхний блок падает, башня шатается.
   Каждые 5 уровней — слово из твоих ошибок/повторений (st.weak, SRS, «Выученные слова»),
   с 10-го уровня включаются таймер и аудио-вопросы. За каждые 10 блоков — награда. */
var JG = null;
var JG_SHOW = 5, JG_START_LIVES = 3, JG_AWARD_STEP = 10, JG_TIMER_FROM = 10;
/* v20: ответ показывается дольше, чтобы успеть прочитать слово, пиньинь и перевод */
var JG_OK_DELAY = 2300, JG_BAD_DELAY = 3600, JG_FALL_DELAY = 2200;
var JG_DIFFS = HSK_DIFFS;
var JG_COLORS = ['#FFE082', '#A5D6A7', '#90CAF9', '#CE93D8', '#FFAB91', '#80DEEA'];
var JG_TYPES = {
  zh2ru: {ask:'Как переводится слово?'},
  ru2zh: {ask:'Выбери иероглифы'},
  py2zh: {ask:'Какой иероглиф так читается?'},
  zh2py: {ask:'Как читается слово? Выбери пиньинь'},
  au2ru: {ask:'Слушай и выбери перевод'},
  au2zh: {ask:'Слушай и выбери слово'}
};
function jgNow(){ return (window.performance && window.performance.now) ? window.performance.now() : Date.now(); }
function jgDiff(d){ return hskDiffKey(d); }
function jgTimeLimit(lvl){
  if(lvl < JG_TIMER_FROM) return 0;
  return Math.max(4500, 9000 - (lvl - JG_TIMER_FROM) * 400);
}
function jgOptType(qtype){
  if(qtype === 'zh2ru' || qtype === 'au2ru') return 'ru';
  if(qtype === 'zh2py') return 'py';
  return 'zh';
}
function jgLabel(type, w){
  if(type === 'ru') return shortTr(w.r);
  if(type === 'zh') return wChars(w);
  return String(w.p || '');
}
function jgSameSound(a, b){ return pyNorm(a && a.p) === pyNorm(b && b.p); }
function jgDistinctKey(type, w){
  if(type === 'ru') return 'ru:' + jgLabel('ru', w).toLowerCase();
  if(type === 'py') return 'py:' + pyNorm(w.p);
  return 'zh:' + wChars(w);
}
/* вес слова: ошибки в играх (st.weak) + ошибки в основном приложении + SRS-повторы (st.prog) */
function jgWordWeight(w, st){
  var wk = (st && st.weak) || {}, s = wChars(w), n = 0, a;
  a = wk[w.n]; if(a && a.n) n += a.n;
  a = wk['cn:' + w.h]; if(a && a.n) n += a.n;
  a = wk['cn:' + s]; if(a && a.n) n += a.n;
  var pr = st && st.prog && st.prog.cn && st.prog.cn[w.n];
  if(pr){ if(pr.w) n += pr.w * 2; else n += 1; }
  return n;
}
var jgPoolCache = null;
function jgAllPool(){
  if(jgPoolCache) return jgPoolCache;
  var raw = [], out = [], seen = {}, i;
  try{
    raw = hskPool('h79').concat(hskPool('cw'));
    // h79 уже включает все уровни HSK 1–9; уникальность добьём по иероглифам ниже
  }catch(e){ raw = []; }
  for(i = 0; i < raw.length; i++){
    var w = raw[i];
    if(!w || !w.h || !w.p || !w.r) continue;
    var s = wChars(w);
    if(!s || seen[s]) continue;
    seen[s] = 1; out.push(w);
  }
  return (jgPoolCache = out);
}
/* слова для «золотых» уровней: сначала самые частые ошибки, потом SRS-повторы и «в процессе» */
function jgPriorityPool(){
  var st = loadState(), all = jgAllPool(), arr = [], i;
  var learnMap = learnStateMap('cn');
  for(i = 0; i < all.length; i++){
    var w = all[i], weight = jgWordWeight(w, st);
    var info = learnInfo('cn', w);
    var active = info.text && learnIsActiveEntry(learnMap[info.text]);
    if(weight > 0 || active) arr.push({w:w, wt: weight * 10 + (active ? 5 : 1)});
  }
  arr.sort(function(a, b){ return b.wt - a.wt; });
  var out = [];
  for(i = 0; i < arr.length; i++) out.push(arr[i].w);
  return out;
}
function jgPickWord(jg){
  var pool = earPoolFor(jg.diff), weak = jgPriorityPool(), lvl = jg.height + 1, i, w;
  var usedN = 0;
  for(var k in jg.used){ if(jg.used.hasOwnProperty(k)) usedN++; }
  if(usedN >= Math.floor(pool.length * 0.75)) jg.used = {};
  var mustWeak = (lvl % 5 === 0), stW = loadState();
  if(weak.length && (mustWeak || Math.random() < 0.3)){
    for(i = 0; i < 60; i++){
      w = weak[Math.floor(Math.random() * weak.length)];
      if(w && !jg.used[w.n] && w.n !== jg.lastN) return {w:w, weak:true, hard:jgWordWeight(w, stW) > 0};
    }
    for(i = 0; i < weak.length; i++){
      w = weak[i];
      if(w && w.n !== jg.lastN) return {w:w, weak:true, hard:jgWordWeight(w, stW) > 0};
    }
  }
  for(i = 0; i < 250; i++){
    w = pool[Math.floor(Math.random() * pool.length)];
    if(!w || jg.used[w.n] || w.n === jg.lastN) continue;
    return {w:w, weak:false};
  }
  w = pool[Math.floor(Math.random() * pool.length)];
  return w ? {w:w, weak:false} : null;
}
function jgPickType(jg, lvl){
  var types, t, i;
  if(lvl < 5) types = ['zh2ru', 'ru2zh'];
  else if(lvl < JG_TIMER_FROM) types = ['zh2ru', 'ru2zh', 'py2zh', 'zh2py'];
  else types = ['zh2ru', 'ru2zh', 'py2zh', 'zh2py', 'au2ru', 'au2zh'];
  for(i = 0; i < 12; i++){
    t = types[Math.floor(Math.random() * types.length)];
    if(t !== jg.lastType) break;
  }
  return t;
}
function jgBuildOpts(w, qtype, pool){
  var ot = jgOptType(qtype), opts = [{w:w, ok:true}], seen = {}, guard, i, pass, src, c, k;
  seen[jgDistinctKey(ot, w)] = 1;
  // нельзя брать омофоны: при выборе пиньиня или иероглифа по звуку они сделали бы вопрос неоднозначным
  var noHomo = (ot === 'py' || qtype === 'py2zh' || qtype === 'au2zh');
  for(pass = 0; pass < 2 && opts.length < 4; pass++){
    src = pass === 0 ? pool : jgAllPool();
    guard = 0;
    while(opts.length < 4 && guard < 900){
      guard++;
      c = src[Math.floor(Math.random() * src.length)];
      if(!c || c.n === w.n || !c.p || !c.r) continue;
      if(noHomo && jgSameSound(c, w)) continue;
      k = jgDistinctKey(ot, c);
      if(seen[k]) continue;
      seen[k] = 1;
      opts.push({w:c, ok:false});
    }
  }
  opts = shuffle(opts);
  var correct = 0;
  for(i = 0; i < opts.length; i++) if(opts[i].ok) correct = i;
  return {opts:opts, correct:correct};
}
function jgWordLabel(w){
  return '<b>' + esc(wChars(w)) + '</b>' + (w.p ? ' <span class="jg-wpy">' + esc(w.p) + '</span>' : '') + ' — ' + esc(shortTr(w.r));
}
/* башня: показываем только верхние JG_SHOW блоков (высота в HUD), кратные 5 — золотые ⭐ */
function jgTowerHtml(){
  var n = JG.height, from = Math.max(0, n - JG_SHOW), h = '', i;
  h += '<div class="jg-tower" id="jgTower">';
  if(from >= n){
    h += '<div class="jg-empty">Поставь первый блок — ответь верно!</div>';
  }else{
    h += '<div class="jg-blocks" id="jgBlocks">';
    for(i = from; i < n; i++){
      var star = (i + 1) % 5 === 0;
      var col = JG_COLORS[i % JG_COLORS.length];
      var off = ((i * 7) % 5 - 2) * 2.2;
      var rot = ((i * 3) % 3 - 1) * 0.9;
      var cls = 'jg-blk' + (star ? ' jg-star' : '') + (JG.justAdded && i === n - 1 ? ' jg-new' : '');
      var style = (star ? '' : 'background:' + col + ';') + 'transform:translateX(' + off.toFixed(1) + 'px) rotate(' + rot.toFixed(1) + 'deg);';
      h += '<div class="' + cls + '" style="' + style + '">' + (star ? '<span>⭐ ' + (i + 1) + '</span>' : '') + '</div>';
    }
    h += '</div>';
  }
  h += '</div>';
  return h;
}
function jgPromptHtml(type, w){
  var s = wChars(w), py = w.p || '';
  if(type === 'zh2ru' || type === 'zh2py'){
    return '<div class="jg-prompt"><div class="jg-word">' + esc(s) + '</div>' +
      '<button class="jg-say" data-jg="say" aria-label="прослушать" title="Прослушать">🔊</button></div>';
  }
  if(type === 'ru2zh'){
    return '<div class="jg-prompt"><div class="jg-ru-big">' + esc(shortTr(w.r)) + '</div></div>';
  }
  if(type === 'py2zh'){
    return '<div class="jg-prompt"><div class="jg-py-big">' + esc(py) + '</div></div>';
  }
  return '<div class="jg-prompt"><button class="jg-bigsay" data-jg="say" aria-label="повторить слово" title="Повторить">🔊</button>' +
    '<div class="jg-hint-sm">Нажми, чтобы<br>повторить</div></div>';
}
function jgOptsHtml(type, opts){
  var ot = jgOptType(type), h = '', i;
  for(i = 0; i < opts.length; i++){
    var w = opts[i].w, inner = '';
    if(ot === 'ru'){
      inner = '<span class="jg-opt-ru">' + esc(shortTr(w.r)) + '</span>';
    }else if(ot === 'py'){
      inner = '<span class="jg-opt-pyb">' + esc(w.p || '') + '</span>';
    }else{
      var s = wChars(w), len = s.length;
      var zc = len <= 1 ? ' jg-z1' : (len === 2 ? ' jg-z2' : (len === 3 ? ' jg-z3' : ' jg-z4'));
      inner = '<span class="jg-opt-zh' + zc + '">' + esc(s) + '</span>';
      if(type === 'ru2zh' || type === 'au2zh') inner += '<span class="jg-opt-py">' + esc(w.p || '') + '</span>';
    }
    h += '<button class="jg-opt jg-ot-' + ot + '" data-jg-opt="' + i + '">' + inner + '</button>';
  }
  return h;
}
function jgPaintStat(){
  if(!JG) return;
  var lv = document.getElementById('jgLives'), hh = document.getElementById('jgH'), cb = document.getElementById('jgCombo');
  if(lv) lv.innerHTML = '<span class="fg-hearts' + (JG.hearts <= 1 ? ' fg-low' : '') + '">' + livesTxt(JG.hearts, JG.maxHearts) + '</span>';
  if(hh) hh.textContent = JG.height;
  if(cb) cb.textContent = 'комбо ×' + JG.combo;
}
function jgPaintTower(){
  var t = document.getElementById('jgTower');
  if(!t || !JG) return;
  t.outerHTML = jgTowerHtml();
  JG.justAdded = false;
}
function startJenga(){
  stopJenga();
  var body = document.getElementById('jengaBody');
  if(!body) return;
  var st0 = loadState(), rec = (st0.rec && st0.rec.jenga) || 0;
  JG = {stage:'intro', diff:jgDiff(st0.jgDiff), height:0, hearts:JG_START_LIVES, maxHearts:JG_START_LIVES,
        ok:0, bad:0, combo:0, bestCombo:0, awGot:0, used:{}, q:null, lock:true, over:false, fin:false,
        raf:0, timer:0, fallT:0, colT:0, rec:rec, lastType:'', lastN:0, justAdded:false};
  body.innerHTML =
    '<div class="mg-head"><button class="icon-btn" data-go="scr-games">←</button>' +
    '<div class="mg-title">🧱 Слово-дженга</div>' +
    '<div class="mg-stat"><span id="jgLives"></span></div></div>' +
    '<div id="jgStage"></div>';
  jgIntroPaint();
}
function stopJenga(){
  if(JG){
    JG.over = true;
    if(JG.raf) cancelAnimationFrame(JG.raf);
    if(JG.timer) clearTimeout(JG.timer);
    if(JG.fallT) clearTimeout(JG.fallT);
    if(JG.colT) clearTimeout(JG.colT);
  }
  JG = null;
}
function jgIntroPaint(){
  if(!JG) return;
  JG.stage = 'intro';
  var st = document.getElementById('jgStage');
  if(!st) return;
  var stt = loadState(), cur = jgDiff(JG.diff), h = '', i;
  h += '<div class="er-intro jg-intro"><div class="er-big">🧱</div>' +
    '<h3>Строй башню из слов!</h3>' +
    '<p>Каждый верный ответ ставит блок наверх — башня растёт, а уровень становится выше. ' +
    'Ошибка или конец времени отнимают ♥ (их три), верхний блок падает, а башня шатается. ' +
    'Каждые 5 уровней попадаются слова из твоих ошибок и повторений, с 10-го уровня включаются таймер и аудио-вопросы. ' +
    'За каждые ' + JG_AWARD_STEP + ' блоков — награда!</p>' +
    '<div class="er-diffs-h">Выбери сложность:</div><div class="er-diffs er-diffs-hsk">';
  for(i = 0; i < JG_DIFFS.length; i++){
    var d = JG_DIFFS[i], cnt = 0;
    try{ cnt = earPoolFor(d.key).length; }catch(e){}
    h += '<button class="er-diff' + (d.key === cur ? ' on' : '') + '" data-jg-diff="' + d.key + '">' +
      '<b>' + d.ico + ' ' + d.name + '</b><small>' + d.sub + ' · ' + cnt + ' слов</small></button>';
  }
  h += '</div>' +
    '<p class="er-recz">🏆 Рекорд: <b>' + JG.rec + '</b> блоков · 🎁 наград: <b>' + awards(stt, 'jenga') + '</b></p>' +
    '<button class="btn know er-start" data-jg="start">▶ Начать</button></div>';
  st.innerHTML = h;
  jgPaintStat();
  try{ window.scrollTo(0, 0); }catch(e){}
}
function jgStart(){
  if(!JG) return;
  JG.stage = 'play'; JG.height = 0; JG.hearts = JG.maxHearts; JG.ok = 0; JG.bad = 0;
  JG.combo = 0; JG.bestCombo = 0; JG.awGot = 0; JG.used = {}; JG.q = null; JG.lock = false;
  JG.over = false; JG.fin = false; JG.lastType = ''; JG.lastN = 0; JG.justAdded = false;
  if(JG.raf){ cancelAnimationFrame(JG.raf); JG.raf = 0; }
  if(JG.timer){ clearTimeout(JG.timer); JG.timer = 0; }
  if(JG.fallT){ clearTimeout(JG.fallT); JG.fallT = 0; }
  if(JG.colT){ clearTimeout(JG.colT); JG.colT = 0; }
  jgNext();
  try{ window.scrollTo(0, 0); }catch(e){}
}
function jgNext(){
  if(!JG || JG.over) return;
  if(JG.hearts <= 0){ jgFinish(); return; }
  var lvl = JG.height + 1;
  var pick = jgPickWord(JG);
  if(!pick || !pick.w){ jgFinish(); return; }
  var w = pick.w, type = jgPickType(JG, lvl), pool = earPoolFor(JG.diff);
  JG.used[w.n] = 1; JG.lastN = w.n; JG.lastType = type;
  var bo = jgBuildOpts(w, type, pool);
  var tl = jgTimeLimit(lvl);
  JG.q = {type:type, w:w, weak:!!pick.weak, opts:bo.opts, correct:bo.correct, answered:false,
          total:tl, t0:tl ? jgNow() : 0, timeLeft:tl, lvl:lvl};
  JG.lock = false;
  var st = document.getElementById('jgStage');
  if(!st) return;
  var df = hskDiffInfo(JG.diff);
  var weakTag = pick.weak ? (pick.hard ? (lvl % 5 === 0 ? '⭐ Из твоих ошибок' : '🔁 Повторение') : '📚 Из твоих слов') : '';
  var h = '<div class="jg-board">' +
    '<div class="er-top jg-top"><div class="er-lvl"><span>Ур. <b>' + lvl + '</b> · ' + df.ico + ' ' + df.name + '</span>' +
      '<span><span id="jgCombo">комбо ×' + JG.combo + '</span> · 🧱 <b id="jgH">' + JG.height + '</b></span></div>' +
      '<div class="er-timebar"' + (tl ? '' : ' style="display:none"') + '><i id="jgTimeFill" style="width:100%"></i></div></div>' +
    jgTowerHtml() +
    '<div class="jg-card" id="jgCard">' +
      '<div class="jg-qtype">' + (weakTag ? '<span class="jg-weak-tag">' + weakTag + '</span>' : '') +
        '<span>' + JG_TYPES[type].ask + '</span></div>' +
      jgPromptHtml(type, w) +
      '<div class="jg-opts">' + jgOptsHtml(type, bo.opts) + '</div>' +
    '</div>' +
    '<div class="er-toast jg-toast" id="jgToast">' + (tl ? '⏱ Время пошло!' : 'Выбери верный ответ — и блок встанет на башню!') + '</div>' +
  '</div>';
  st.innerHTML = h;
  JG.justAdded = false;
  jgPaintStat();
  if(type === 'au2ru' || type === 'au2zh') A.speak(wChars(w), 'cn');
  if(tl) JG.raf = requestAnimationFrame(jgLoop);
}
function jgLoop(){
  if(!JG || JG.over || !JG.q || JG.q.answered) return;
  var q = JG.q, left = Math.max(0, q.total - (jgNow() - q.t0));
  q.timeLeft = left;
  var fill = document.getElementById('jgTimeFill');
  if(fill){
    var pct = Math.max(0, Math.min(100, 100 * left / q.total));
    fill.style.width = pct + '%';
    fill.className = pct < 30 ? 'er-low' : (pct < 55 ? 'er-mid' : '');
  }
  if(left <= 0){ jgTimeout(); return; }
  JG.raf = requestAnimationFrame(jgLoop);
}
function jgTimeout(){
  if(!JG || JG.over || !JG.q || JG.q.answered) return;
  jgWrong(-1);
}
function jgAnswer(oi){
  if(!JG || JG.over || JG.lock || !JG.q || JG.q.answered) return;
  var q = JG.q, o = q.opts[oi];
  if(!o) return;
  q.answered = true; JG.lock = true;
  q.timeLeft = q.total ? Math.max(0, q.total - (jgNow() - q.t0)) : 0;
  if(JG.raf){ cancelAnimationFrame(JG.raf); JG.raf = 0; }
  var opts = document.querySelectorAll('#jgStage .jg-opt'), i;
  for(i = 0; i < opts.length; i++) opts[i].disabled = true;
  var btn = opts[oi], toast = document.getElementById('jgToast');
  if(o.ok){
    JG.ok++; JG.combo++;
    if(JG.combo > JG.bestCombo) JG.bestCombo = JG.combo;
    JG.height++;
    var aw = Math.floor(JG.height / JG_AWARD_STEP);
    if(aw > JG.awGot){ addAward('jenga', aw - JG.awGot); JG.awGot = aw; }
    learnHit('cn', q.w, 'jenga', true);
    if(btn) btn.classList.add('jg-ok');
    if(toast){
      toast.className = 'er-toast jg-toast ok';
      toast.innerHTML = '✓ ' + jgWordLabel(q.w) + ' · +1 блок' + (JG.combo >= 2 ? ' · комбо ×' + JG.combo : '');
    }
    blip(true);
    if(q.type !== 'au2ru' && q.type !== 'au2zh') A.speak(wChars(q.w), 'cn');
    JG.justAdded = true;
    jgPaintStat();
    jgPaintTower();
    var self = JG;
    JG.timer = setTimeout(function(){
      if(JG !== self || self.over) return;
      self.timer = 0; self.lock = false; jgNext();
    }, JG_OK_DELAY);
  }else{
    jgWrong(oi);
  }
}
function jgWrong(oi){
  if(!JG || JG.over || !JG.q) return;
  var q = JG.q;
  q.answered = true; JG.lock = true;
  if(JG.raf){ cancelAnimationFrame(JG.raf); JG.raf = 0; }
  JG.hearts--; JG.bad++; JG.combo = 0;
  learnHit('cn', q.w, 'jenga', false);
  markWeak(q.w.n, wChars(q.w) + ' ' + (q.w.p || '') + ' — ' + shortTr(q.w.r), 'jenga');
  var opts = document.querySelectorAll('#jgStage .jg-opt'), i;
  for(i = 0; i < opts.length; i++){
    opts[i].disabled = true;
    if(i === q.correct) opts[i].classList.add('jg-ok');
    else if(i === oi) opts[i].classList.add('jg-bad');
  }
  var hadBlock = JG.height > 0;
  var tower = document.getElementById('jgTower');
  var topEl = document.querySelector('#jgBlocks .jg-blk:last-child');
  if(hadBlock && topEl) topEl.classList.add('jg-fall');
  if(hadBlock && tower) tower.classList.add('jg-shake');
  JG.height = Math.max(0, JG.height - 1);
  var toast = document.getElementById('jgToast');
  var head = oi < 0 ? '⏰ Время вышло! ' : '✗ Неверно! ';
  if(toast){
    toast.className = 'er-toast jg-toast bad';
    toast.innerHTML = head + 'Это ' + jgWordLabel(q.w) + (hadBlock ? ' · −1 ♥, блок упал' : ' · −1 ♥');
  }
  blip(false);
  jgPaintStat();
  var self = JG;
  if(JG.hearts <= 0){
    var blocks = document.getElementById('jgBlocks');
    if(blocks) blocks.classList.add('jg-collapse');
    if(toast) toast.innerHTML = '💥 Башня рухнула! Это ' + jgWordLabel(q.w);
    JG.colT = setTimeout(function(){
      if(JG !== self || self.over) return;
      self.colT = 0; jgFinish();
    }, JG_FALL_DELAY);
    return;
  }
  if(hadBlock){
    if(JG.fallT) clearTimeout(JG.fallT);
    JG.fallT = setTimeout(function(){
      if(JG !== self || self.over) return;
      self.fallT = 0; jgPaintTower();
    }, 430);
  }
  JG.timer = setTimeout(function(){
    if(JG !== self || self.over) return;
    self.timer = 0; self.lock = false; jgNext();
  }, JG_BAD_DELAY);
}
function jgFinish(){
  if(!JG || JG.over) return;
  JG.over = true; JG.lock = true; JG.stage = 'fin';
  if(JG.raf){ cancelAnimationFrame(JG.raf); JG.raf = 0; }
  if(JG.timer){ clearTimeout(JG.timer); JG.timer = 0; }
  if(JG.fallT){ clearTimeout(JG.fallT); JG.fallT = 0; }
  if(JG.colT){ clearTimeout(JG.colT); JG.colT = 0; }
  var aw = JG.awGot || 0;
  var rec = saveRec('jenga', JG.height, 'max');
  gsAdd('jenga', JG.ok, JG.bad, {best: rec.best});
  var st = loadState(), weak = weakTop(st, 4);
  var weakTxt = weak.length ? '<div class="mg-weak">🧠 Слабые места: ' + weak.map(function(x){ return esc(x.label) + ' ×' + x.n; }).join(' · ') + '</div>' : '';
  var df = hskDiffInfo(JG.diff);
  var stage = document.getElementById('jgStage');
  if(stage){
    stage.innerHTML = '<div class="mg-fin er-fin"><h3>💥 Башня рухнула</h3>' +
      '<p>' + df.ico + ' Сложность: <b>' + df.name + '</b> (' + df.sub + ')' +
      '<br>🧱 Высота башни: <b>' + JG.height + '</b> блоков · верных ответов: <b>' + JG.ok + '</b> · ошибок: <b>' + JG.bad + '</b> · лучшее комбо: <b>×' + JG.bestCombo + '</b>' +
      '<br>' + (aw > 0 ? '🎁 Наград получено: <b>+' + aw + '</b> (по одной за каждые ' + JG_AWARD_STEP + ' блоков)' : 'Дойди до ' + JG_AWARD_STEP + ' блоков за партию — получишь награду!') +
      '<br>🏆 Рекорд: <b>' + rec.best + '</b> блоков' + (rec.isRec ? ' — новый!' : '') + '</p>' + weakTxt +
      '<div class="row2"><button class="btn know" data-jg="again">Ещё раз</button>' +
      '<button class="btn" data-jg="intro">Сменить сложность</button>' +
      '<button class="btn" data-go="scr-games">В меню</button></div></div>';
  }
  jgPaintStat();
  fanfare();
}

/* ================= ТРИО (CN) =================
   Три колонки: иероглиф · пиньинь · перевод. Игрок выбирает по одной карточке в каждой колонке —
   верная тройка окрашивается одним цветом (палитра «Сопоставления») и озвучивается, неверная —
   вспыхивает красным и добавляет лишний ход. v20: раунды без конца — в каждом раунде 5 новых слов
   из выбранной сложности (без повторов, пока не закончится весь пул, потом круг начинается заново).
   Рекорд — больше всего троек за одну партию (партию завершают кнопкой «🏁 Завершить» или уходом).
   В каждом раунде до 2 слов из ошибок/повторений/«в процессе»; за собранный раунд — награда. */
var TR = null;
var TR_WORDS = 5, TR_PICK_DELAY = 230, TR_BAD_DELAY = 560;
var TR_DIFFS = HSK_DIFFS;
function trDiff(d){ return hskDiffKey(d); }
function trRu(w){ return shortTr(w && w.r); }
function trRuKey(w){ return trRu(w).toLowerCase().replace(/ё/g, 'е'); }
function trKeysNew(){ return {h:{}, p:{}, r:{}}; }
/* слово подходит в раунд, если его иероглифы, пиньинь и перевод не повторяют уже выбранные */
function trCanAdd(list, w, keys){
  if(!w || !w.h || !w.p || !w.r) return false;
  var s = wChars(w), pk = pyNorm(w.p), rk = trRuKey(w);
  if(!s || !pk || !rk) return false;
  if(keys.h[s] || keys.p[pk] || keys.r[rk]) return false;
  for(var i = 0; i < list.length; i++) if(list[i].n === w.n) return false;
  return true;
}
function trPut(list, w, keys){
  list.push(w);
  keys.h[wChars(w)] = 1; keys.p[pyNorm(w.p)] = 1; keys.r[trRuKey(w)] = 1;
}
function trRoundWords(tr){
  var pool = earPoolFor(tr.diff), weak = [], out = [], keys = trKeysNew(), weakN = 0, i, cand;
  try{ weak = jgPriorityPool(); }catch(e){ weak = []; }
  // 1) до 2 слов из ошибок / повторений / «в процессе» (весомые слова, с небольшим разбросом);
  //    их можно повторять в следующих раундах партии — для запоминания это только полезнее
  var wa = [];
  for(i = 0; i < weak.length && wa.length < 14; i++){
    cand = weak[i];
    if(cand && trCanAdd(out, cand, keys)) wa.push(cand);
  }
  wa = shuffle(wa);
  var weakWant = Math.min(2, wa.length);
  for(i = 0; i < wa.length && weakN < weakWant; i++){
    if(trCanAdd(out, wa[i], keys)){ trPut(out, wa[i], keys); weakN++; }
  }
  // 2) остальные — новые слова из пула выбранной сложности (без повторов до конца круга)
  var rest = shuffle(pool);
  for(i = 0; i < rest.length && out.length < TR_WORDS; i++){
    cand = rest[i];
    if(tr.used[cand.n] || !trCanAdd(out, cand, keys)) continue;
    trPut(out, cand, keys);
  }
  // 3) новые слова в пуле закончились — начинаем круг заново (хоть 1000+ слов без повторов)
  if(out.length < TR_WORDS){
    tr.used = {};
    tr.wrap = (tr.wrap || 0) + 1;
    rest = shuffle(pool);
    for(i = 0; i < rest.length && out.length < TR_WORDS; i++){
      cand = rest[i];
      if(!trCanAdd(out, cand, keys)) continue;
      trPut(out, cand, keys);
    }
  }
  for(i = 0; i < out.length; i++) tr.used[out[i].n] = 1;
  return {words:out, weak:weakN, wrap:tr.wrap || 0};
}
function trPaintStat(){
  if(!TR) return;
  var s = document.getElementById('trStat');
  if(s){
    if(TR.stage === 'fin'){
      s.innerHTML = '🎯 <b>' + TR.ok + '</b> троек · ходов <b>' + TR.moves + '</b>';
    }else{
      s.textContent = TR.rec ? '🏆 рекорд: ' + TR.rec + ' троек' : '🏆 рекорда пока нет';
    }
  }
  var mv = document.getElementById('trMoves');
  if(mv) mv.textContent = TR.moves;
  var dn = document.getElementById('trDone');
  if(dn) dn.textContent = TR.ok;
}
function startTrio(){
  stopTrio();
  var body = document.getElementById('trioBody');
  if(!body) return;
  var st0 = loadState(), rec = (st0.rec && st0.rec.trio) || 0;
  TR = {stage:'intro', diff:trDiff(st0.trDiff), round:0, roundsDone:0, wrap:0, saved:false, words:[], order:null, done:[], sel:{h:-1, p:-1, r:-1},
        pickT:0, timer:0, lock:true, moves:0, ok:0, bad:0, awGot:0, used:{}, over:false, fin:false, rec:rec};
  body.innerHTML =
    '<div class="mg-head"><button class="icon-btn" data-go="scr-games">←</button>' +
    '<div class="mg-title">🎯 Трио</div>' +
    '<div class="mg-stat" id="trStat"></div></div>' +
    '<div id="trStage"></div>';
  trIntroPaint();
}
/* сохранить текущую бесконечную партию (рекорд — больше всего троек, статистика) */
function trSaveRun(){
  if(!TR || TR.saved || !(TR.ok > 0)) return null;
  TR.saved = true;
  var rec = saveRec('trio', TR.ok, 'max');
  var g = gsAdd('trio', TR.ok, TR.bad, {best: rec.best});
  return {best: rec.best, isRec: rec.isRec, g: g};
}
function stopTrio(){
  if(TR){
    if(TR.stage === 'play'){ try{ trSaveRun(); }catch(e){} }
    TR.over = true;
    if(TR.timer) clearTimeout(TR.timer);
    if(TR.pickT) clearTimeout(TR.pickT);
  }
  TR = null;
}
function trIntroPaint(){
  if(!TR) return;
  TR.stage = 'intro';
  var st = document.getElementById('trStage');
  if(!st) return;
  var stt = loadState(), cur = trDiff(TR.diff), h = '', i;
  h += '<div class="er-intro tr-intro"><div class="er-big">🎯</div>' +
    '<h3>Собери тройку: 汉字 · 拼音 · перевод</h3>' +
    '<p>В каждом раунде — ' + TR_WORDS + ' новых слов в трёх колонках: иероглифы, пиньинь и переводы. ' +
    'Кликни по одной карточке в каждой колонке: если они про одно слово, тройка окрасится одним цветом и озвучится. ' +
    'Ошибка добавляет лишний ход. Раунды идут без конца: слова из выбранной сложности не повторяются, пока не закончится весь пул, а потом круг начинается заново — можно собрать хоть 1000 слов! ' +
    'В каждом раунде встречаются слова из твоих ошибок и повторений, а за собранный раунд дают награду 🎁. ' +
    'Когда захочешь остановиться — нажми «🏁 Завершить»: рекорд — больше всего троек за одну партию!</p>' +
    '<div class="er-diffs-h">Выбери сложность:</div><div class="er-diffs er-diffs-hsk">';
  for(i = 0; i < TR_DIFFS.length; i++){
    var d = TR_DIFFS[i], cnt = 0;
    try{ cnt = earPoolFor(d.key).length; }catch(e){}
    h += '<button class="er-diff' + (d.key === cur ? ' on' : '') + '" data-tr-diff="' + d.key + '">' +
      '<b>' + d.ico + ' ' + d.name + '</b><small>' + d.sub + ' · ' + cnt + ' слов</small></button>';
  }
  h += '</div>' +
    '<p class="er-recz">🏆 Лучший результат: <b>' + (TR.rec ? TR.rec + ' троек' : 'пока нет') + '</b> · 🎁 наград: <b>' + awards(stt, 'trio') + '</b></p>' +
    '<button class="btn know er-start" data-tr="start">▶ Начать</button></div>';
  st.innerHTML = h;
  trPaintStat();
  try{ window.scrollTo(0, 0); }catch(e){}
}
function trStart(){
  if(!TR) return;
  TR.stage = 'play'; TR.round = 0; TR.roundsDone = 0; TR.wrap = 0; TR.saved = false;
  TR.moves = 0; TR.ok = 0; TR.bad = 0; TR.awGot = 0; TR.used = {};
  TR.over = false; TR.fin = false;
  var stR = loadState(); TR.rec = (stR.rec && stR.rec.trio) || 0;
  if(TR.timer){ clearTimeout(TR.timer); TR.timer = 0; }
  if(TR.pickT){ clearTimeout(TR.pickT); TR.pickT = 0; }
  trNextRound();
  try{ window.scrollTo(0, 0); }catch(e){}
}
function trNextRound(){
  if(!TR || TR.over) return;
  TR.stage = 'play';
  var rw = trRoundWords(TR);
  if(!rw || rw.words.length < TR_WORDS){ trFinish(); return; }
  TR.words = rw.words;
  TR.done = [];
  for(var d = 0; d < TR_WORDS; d++) TR.done.push(false);
  TR.sel = {h:-1, p:-1, r:-1};
  // порядок карточек в каждой колонке свой; избегаем строк, где все три карточки уже совпали
  var idx = [], i, rowOk;
  for(i = 0; i < TR_WORDS; i++) idx.push(i);
  var hO = shuffle(idx), pO = shuffle(idx), rO, guard = 0;
  do{
    rO = shuffle(idx);
    guard++;
    rowOk = false;
    for(i = 0; i < TR_WORDS; i++) if(hO[i] === pO[i] && pO[i] === rO[i]){ rowOk = true; break; }
  }while(rowOk && guard < 40);
  TR.order = {h:hO, p:pO, r:rO};
  TR.lock = false;
  var df = hskDiffInfo(TR.diff);
  var stage = document.getElementById('trStage');
  if(!stage) return;
  stage.innerHTML = '<div class="tr-board">' +
    '<div class="er-top tr-top"><div class="er-lvl"><span>Раунд <b>' + (TR.round + 1) + '</b> · ' + df.ico + ' ' + df.name + '</span>' +
      '<span>🎯 <b id="trDone">' + TR.ok + '</b> троек · ходов <b id="trMoves">' + TR.moves + '</b></span></div></div>' +
    '<div class="tr-heads"><span>汉字</span><span>拼音</span><span>Перевод</span></div>' +
    '<div class="tr-grid" id="trBoard"></div>' +
    '<div class="er-toast tr-toast" id="trToast">' +
      (rw.weak ? '⭐ В раунде есть слова из твоих ошибок и повторений. ' : '') +
      (rw.wrap ? '🔄 Круг слов пройден — начинаем пул сложности заново! ' : '') +
      'Выбери по одной карточке в каждой колонке — они составят тройку!</div>' +
    '<div class="tr-finrow"><button class="tr-endbtn" data-tr="finish">🏁 Завершить партию</button></div>' +
  '</div>';
  trPaint();
  trPaintStat();
}
function trPaint(){
  var el = document.getElementById('trBoard');
  if(!el || !TR || !TR.order) return;
  var cols = ['h', 'p', 'r'], h = '', c, r, i;
  for(c = 0; c < cols.length; c++){
    var k = cols[c];
    h += '<div class="tr-col">';
    for(r = 0; r < TR_WORDS; r++){
      i = TR.order[k][r];
      var w = TR.words[i], done = !!TR.done[i], sel = (TR.sel[k] === i), inner = '', cls = 'tr-card tr-' + k;
      if(k === 'h'){
        var s = wChars(w), len = s.length;
        cls += ' ' + (len <= 1 ? 'tr-z1' : (len === 2 ? 'tr-z2' : (len === 3 ? 'tr-z3' : 'tr-z4')));
        inner = '<span>' + esc(s) + '</span>';
      }else if(k === 'p'){
        var py = String(w.p || '');
        if(py.length > 9) cls += ' tr-plong';
        inner = '<span>' + esc(py) + '</span>';
      }else{
        inner = '<span>' + esc(trRu(w)) + '</span>';
      }
      if(done) cls += ' tr-ok'; else if(sel) cls += ' tr-sel';
      h += '<button class="' + cls + '" data-tr-pick="' + k + '" data-tr-w="' + i + '"' +
        (done ? mtStyle(i) : '') + (done ? ' disabled' : '') + '>' + inner +
        (done ? '<i class="tr-chk">✓</i>' : '') + '</button>';
    }
    h += '</div>';
  }
  el.innerHTML = h;
}
function trPick(col, wi){
  if(!TR || TR.over || TR.lock || TR.stage !== 'play' || (col !== 'h' && col !== 'p' && col !== 'r')) return;
  if(TR.done[wi]) return;
  TR.sel[col] = (TR.sel[col] === wi) ? -1 : wi;
  if(TR.sel.h >= 0 && TR.sel.p >= 0 && TR.sel.r >= 0){
    TR.lock = true;
    trPaint();
    TR.pickT = setTimeout(function(){
      if(!TR) return;
      TR.pickT = 0; trCheck();
    }, TR_PICK_DELAY);
  }else{
    trPaint();
  }
}
function trCheck(){
  if(!TR || TR.over || TR.stage !== 'play') return;
  var a = TR.sel.h, b = TR.sel.p, c = TR.sel.r;
  if(a < 0 || b < 0 || c < 0) return;
  TR.moves++;
  var toast = document.getElementById('trToast');
  if(a === b && b === c){
    // верная тройка: один цвет на все три карточки, озвучка, засчитываем слово
    var w = TR.words[a];
    TR.done[a] = true; TR.ok++;
    TR.sel = {h:-1, p:-1, r:-1};
    TR.lock = false;
    blip(true);
    A.speak(wChars(w), 'cn');
    learnHit('cn', w, 'trio', true);
    trPaint();
    trPaintStat();
    if(toast){
      toast.className = 'er-toast tr-toast ok';
      toast.innerHTML = '✓ <b>' + esc(wChars(w)) + '</b> <span class="tr-wpy">' + esc(w.p || '') + '</span> — ' + esc(trRu(w));
    }
    var doneN = 0;
    for(var i = 0; i < TR_WORDS; i++) if(TR.done[i]) doneN++;
    if(doneN >= TR_WORDS) trRoundDone();
    return;
  }
  // неверная тройка: красная вспышка, сброс выбора, +1 ход
  TR.bad++;
  TR.lock = true;
  blip(false);
  // красным мигают только три выбранные карточки (а не все карточки этих слов)
  var badPairs = [['h', a], ['p', b], ['r', c]];
  for(var j = 0; j < badPairs.length; j++){
    var badEl = document.querySelector('#trBoard [data-tr-pick="' + badPairs[j][0] + '"][data-tr-w="' + badPairs[j][1] + '"]');
    if(badEl) badEl.classList.add('tr-bad');
  }
  // какие слова виноваты: если пиньинь и перевод выбраны из одного чужого слова — ошибся только иероглиф
  var ids = [];
  if(b === c && a !== b){
    ids = [a];
  }else{
    ids.push(a);
    if(b !== a) ids.push(b);
    if(c !== a && c !== b) ids.push(c);
  }
  for(var k = 0; k < ids.length; k++){
    var ww = TR.words[ids[k]];
    if(!ww) continue;
    markWeak('cn:' + ww.h, wChars(ww) + ' ' + (ww.p || '') + ' — ' + trRu(ww), 'trio');
    learnHit('cn', ww, 'trio', false);
  }
  trPaintStat();
  if(toast){
    toast.className = 'er-toast tr-toast bad';
    toast.innerHTML = '✗ Не совпало! Это не тройка — попробуй другую (+1 ход)';
  }
  TR.timer = setTimeout(function(){
    if(!TR || TR.over) return;
    TR.timer = 0;
    TR.sel = {h:-1, p:-1, r:-1};
    TR.lock = false;
    trPaint();
  }, TR_BAD_DELAY);
}
function trRoundDone(){
  if(!TR || TR.over) return;
  TR.lock = true;
  TR.roundsDone = (TR.roundsDone || 0) + 1;
  addAward('trio', 1); TR.awGot = (TR.awGot || 0) + 1;
  var toast = document.getElementById('trToast');
  if(toast){
    toast.className = 'er-toast tr-toast ok';
    toast.innerHTML = '🎉 Раунд ' + (TR.round + 1) + ' собран! +1 🎁 Готовим следующие слова…';
  }
  trPaintStat();
  TR.timer = setTimeout(function(){
    if(!TR || TR.over) return;
    TR.timer = 0; TR.round++; trNextRound();
  }, 1050);
}
function trFinish(){
  if(!TR || TR.over) return;
  var sv = trSaveRun();
  TR.over = true; TR.lock = true; TR.stage = 'fin';
  if(TR.timer){ clearTimeout(TR.timer); TR.timer = 0; }
  if(TR.pickT){ clearTimeout(TR.pickT); TR.pickT = 0; }
  var aw = TR.awGot || 0;
  var st = loadState();
  var best = sv ? sv.best : ((st.rec && st.rec.trio) || 0);
  var isRec = sv ? sv.isRec : false;
  var g = (sv && sv.g) || ((st.gs && st.gs.trio) || {});
  var weak = weakTop(st, 4);
  var weakTxt = weak.length ? '<div class="mg-weak">🧠 Слабые места: ' + weak.map(function(x){ return esc(x.label) + ' ×' + x.n; }).join(' · ') + '</div>' : '';
  var df = hskDiffInfo(TR.diff);
  var stage = document.getElementById('trStage');
  if(stage){
    stage.innerHTML = '<div class="mg-fin er-fin"><h3>🏁 Партия завершена!</h3>' +
      '<p>' + df.ico + ' Сложность: <b>' + df.name + '</b> (' + df.sub + ')' +
      '<br>🎯 Троек собрано: <b>' + TR.ok + '</b> · раундов: <b>' + (TR.roundsDone || 0) + '</b> · ходов: <b>' + TR.moves + '</b> (идеально — ' + TR.ok + ')' +
      '<br>Ошибок: <b>' + TR.bad + '</b> · точность: <b>' + accPct(g) + '%</b>' +
      '<br>' + (aw > 0 ? '🎁 Наград получено: <b>+' + aw + '</b> (по одной за каждый раунд)' : 'Собери раунд целиком — получишь награду 🎁') +
      '<br>🏆 Лучший результат: <b>' + best + ' троек</b>' + (isRec ? ' — новый!' : '') + '</p>' + weakTxt +
      '<div class="row2"><button class="btn know" data-tr="again">Ещё раз</button>' +
      '<button class="btn" data-tr="intro">Сменить сложность</button>' +
      '<button class="btn" data-go="scr-games">В меню</button></div></div>';
  }
  trPaintStat();
  fanfare();
}

/* ================= СТРОИТЕЛЬ ГРАММАТИЧЕСКИХ СТРУКТУР (CN, v24) =================
   Сверху — карточка структуры (название, формула, значение), под формулой — русский перевод
   предложения (или кнопка-подсказка «Показать перевод» за +1 ошибку, если включён режим «спрятать»).
   Посередине — поле сборки: слоты предложения, знаки препинания стоят на своих местах.
   Снизу — перемешанные кубики со словами: перетаскиваются в слот (drag&drop) или ставятся тапом
   (тап по кубику — в первый свободный слот, тап по кубику в поле — вернуть в банк).
   Сложности (6) — уровни HSK 1..HSK 6: пул предложений = предложения структур своего уровня
   (lv структуры из grammar.js). На HSK 5–6 в банке 1–2 лишних кубика. Партия: 8 предложений;
   за каждые 2 собранных — награда. Очки: 10 за предложение минус 2 за каждую ошибку/подсказку
   (минимум 2). Рекорд — максимум очков за партию; ошибки по структурам копятся в «слабых местах»
   (st.weak['gr:'+id]) и чаще попадаются. */
var GR = null;
var GR_QS = 8, GR_AWARD_STEP = 2;
var GR_DIFFS = [
  {key:'h1', name:'HSK 1', sub:'простые структуры', ico:'🟢'},
  {key:'h2', name:'HSK 2', sub:'структуры HSK 2', ico:'🟢'},
  {key:'h3', name:'HSK 3', sub:'структуры HSK 3', ico:'🟡'},
  {key:'h4', name:'HSK 4', sub:'структуры HSK 4', ico:'🟡'},
  {key:'h5', name:'HSK 5', sub:'структуры HSK 5 + 1–2 лишних кубика', ico:'🟠'},
  {key:'h6', name:'HSK 6', sub:'структуры HSK 6 + 1–2 лишних кубика', ico:'🔴'}
];
var GR_DIFF_MAP = {};
(function(){ for(var i = 0; i < GR_DIFFS.length; i++) GR_DIFF_MAP[GR_DIFFS[i].key] = GR_DIFFS[i]; })();
/* старые сохранённые значения: 0 (Легко HSK 1–2) → h1, 1 (Средне HSK 3–4) → h3, 2 (Сложно) → h5 */
var GR_OLD_NUM = {0:'h1', 1:'h3', 2:'h5'};
function grDiff(d){
  if(typeof d === 'string'){
    if(GR_DIFF_MAP[d]) return d;
    if(GR_OLD_NUM[d] !== undefined) return GR_OLD_NUM[d];
    return 'h1';
  }
  if(d === 0 || d === 1 || d === 2) return GR_OLD_NUM[d];
  return 'h1';
}
function grDiffIndex(key){
  key = grDiff(key);
  for(var i = 0; i < GR_DIFFS.length; i++) if(GR_DIFFS[i].key === key) return i;
  return 0;
}
function grDiffInfo(d){ return GR_DIFFS[grDiffIndex(d)] || GR_DIFFS[0]; }
function grLv(diff){ return grDiffIndex(diff) + 1; }
var GR_PUNCT = '，。？！、；：';
var GR_DISTRACT = ['但是','可是','所以','因为','如果','而且','或者','还是','已经','可以','应该','没有','不是','会','能','要','了','的','吗','呢','吧','也','都','就','还','很','太','真','把','被','比','跟','对','在','有','是','和','让'];
function grData(){
  var d = window.INWORDS_GRAMMAR || {}, st = {}, arr = d.structures || [], ss = d.sentences || [], i, out = [];
  for(i = 0; i < arr.length; i++) if(arr[i] && arr[i].id) st[arr[i].id] = arr[i];
  for(i = 0; i < ss.length; i++){
    var x = ss[i], s = x && st[x.s];
    if(!x || !s || !x.b || !x.b.length) continue;
    var lv = +s.lv;
    if(!(lv >= 1 && lv <= 6)) lv = 1;
    out.push({idx:i, id:x.s, lv:lv, st:s, b:x.b, p:x.p || '', r:x.r || ''});
  }
  return out;
}
var grCache = null;
function grAll(){ if(!grCache) grCache = grData(); return grCache; }
function grPool(diff){
  var lv = grLv(diff), all = grAll(), out = [], i;
  for(i = 0; i < all.length; i++) if(all[i].lv === lv) out.push(all[i]);
  return out;
}
function grWeakWeight(st, id){ var w = st && st.weak && st.weak['gr:' + id]; return (w && w.n) || 0; }
function grPickQuestions(diff){
  var pool = shuffle(grPool(diff)), st = loadState(), weak = [], rest = [], out = [], have = {}, usedIds = {}, i, pass, sh;
  for(i = 0; i < pool.length; i++){
    if(grWeakWeight(st, pool[i].id) > 0) weak.push(pool[i]); else rest.push(pool[i]);
  }
  weak.sort(function(a, b){ return grWeakWeight(st, b.id) - grWeakWeight(st, a.id); });
  var weakWant = Math.min(2, weak.length);
  for(i = 0; i < weakWant; i++){ out.push(weak[i]); have[weak[i].idx] = 1; usedIds[weak[i].id] = 1; }
  var all = rest.concat(weak.slice(weakWant));
  // сначала предложения с ещё не встречавшимися структурами, потом — остальные
  for(pass = 0; pass < 2 && out.length < GR_QS; pass++){
    sh = shuffle(all);
    for(i = 0; i < sh.length && out.length < GR_QS; i++){
      var q = sh[i];
      if(have[q.idx]) continue;
      if(pass === 0 && usedIds[q.id]) continue;
      have[q.idx] = 1; usedIds[q.id] = 1; out.push(q);
    }
  }
  return out;
}
function startGram(){
  stopGram();
  var body = document.getElementById('gramBody');
  if(!body) return;
  var st0 = loadState(), rec = (st0.rec && st0.rec.gram) || 0;
  GR = {stage:'intro', diff:grDiff(st0.grDiff), hideTr:!!st0.grHide, rec:rec, qs:[], qi:0, q:null,
        lock:true, timer:0, score:0, ok:0, bad:0, moves:0, awGot:0, saved:false, over:false, dragId:null,
        mode:'build', structId:(st0.grStruct || null), mix:true};
  window.__grJ = GR;
  window.__grFn = {prep:grPrep, pick:grPickQuestions, diff:grDiff, info:grDiffInfo,
    structs:grStructList, sents:grStructSents, questions:grStructQuestions,
    startMode:grStartMode, openStruct:grOpenStruct, findPairs:grFindPairs, insTargets:grInsertTargets};
  body.innerHTML =
    '<div class="mg-head"><button class="icon-btn" data-go="scr-games">←</button>' +
    '<div class="mg-title gr-title">🏗️ Строитель грамматических структур</div>' +
    '<div class="mg-stat" id="grStat"></div></div>' +
    '<div id="grStage"></div>';
  grIntroPaint();
}
function grStructList(diff){
  var d = window.INWORDS_GRAMMAR || {}, arr = d.structures || [], lv = grLv(diff), out = [], i;
  for(i = 0; i < arr.length; i++) if(arr[i] && arr[i].id && (+arr[i].lv) === lv) out.push(arr[i]);
  return out;
}
function grStructById(id){
  var d = window.INWORDS_GRAMMAR || {}, arr = d.structures || [], i;
  for(i = 0; i < arr.length; i++) if(arr[i] && arr[i].id === id) return arr[i];
  return null;
}
function grStructSents(id){
  var all = grAll(), out = [], i;
  for(i = 0; i < all.length; i++) if(all[i].id === id) out.push(all[i]);
  return out;
}
function grModeName(m){
  if(m === 'find') return '🔍 Найти ошибку';
  if(m === 'insert') return '✏️ Вставь слово';
  return '🧱 Собрать предложение';
}
function grInfoLv(lv){
  lv = +lv;
  if(!(lv >= 1 && lv <= 6)) lv = 1;
  return GR_DIFFS[lv - 1] || GR_DIFFS[0];
}
function grSaveRun(){
  if(!GR || GR.saved || !(GR.ok > 0)) return null;
  GR.saved = true;
  var rec = saveRec('gram', GR.score, 'max');
  var g = gsAdd('gram', GR.ok, GR.bad, {best: rec.best});
  return {best: rec.best, isRec: rec.isRec, g: g};
}
function stopGram(){
  if(GR){
    if(GR.stage === 'play' || GR.stage === 'fin'){ try{ grSaveRun(); }catch(e){} }
    GR.over = true;
    if(GR.timer) clearTimeout(GR.timer);
    if(window.__grJ === GR){ window.__grJ = null; }
  }
  GR = null;
}
function grPaintStat(){
  if(!GR) return;
  var s = document.getElementById('grStat');
  if(!s) return;
  if(GR.stage === 'fin') s.innerHTML = '🎯 <b>' + GR.ok + '</b>/' + (GR.qs.length || GR_QS) + ' · ✗ <b>' + GR.bad + '</b>';
  else s.textContent = GR.rec ? '🏆 рекорд: ' + GR.rec + ' очков' : '🏆 рекорда пока нет';
}
function grIntroPaint(){
  if(!GR) return;
  GR.stage = 'intro';
  var st = document.getElementById('grStage');
  if(!st) return;
  var stt = loadState(), cur = grDiff(GR.diff), h = '', i;
  var list = grStructList(cur), cont = grStructById(GR.structId);
  h += '<div class="er-intro gr-intro"><div class="er-big">🏗️</div>' +
    '<h3>Грамматические структуры HSK 1–6</h3>' +
    '<p>Выбери уровень HSK, затем конкретную структуру: откроется карточка с теорией, формулой, типичными ошибками и примерами. ' +
    'Тренировать структуру можно тремя способами: собрать предложение из кубиков, найти ошибку в порядке слов или вставить пропущенное слово. ' +
    'Или запусти смешанную партию из ' + GR_QS + ' предложений уровня. За каждые ' + GR_AWARD_STEP + ' верных задания — награда 🎁.</p>' +
    (cont ? '<button class="gr-cont" data-gr-cont="' + esc(cont.id) + '" type="button">▶ Продолжить: <b>' + esc(cont.g) + '</b><small>' + esc(cont.f) + '</small></button>' : '') +
    '<div class="er-diffs-h">Выбери сложность (уровень HSK):</div><div class="er-diffs">';
  for(i = 0; i < GR_DIFFS.length; i++){
    var d = GR_DIFFS[i], cnt = 0, sc = 0;
    try{ cnt = grPool(d.key).length; sc = grStructList(d.key).length; }catch(e){}
    h += '<button class="er-diff' + (d.key === cur ? ' on' : '') + '" data-gr-diff="' + d.key + '">' +
      '<b>' + d.ico + ' ' + d.name + '</b><small>' + d.sub + ' · ' + sc + ' стр. · ' + cnt + ' предл.</small></button>';
  }
  h += '</div>' +
    '<button class="btn know er-start gr-mixbtn" data-gr="start" type="button">🎲 Смешанная партия ' + grDiffInfo(cur).name + ' · ' + GR_QS + ' предложений</button>' +
    '<div class="er-diffs-h">Перевод предложения под формулой:</div>' +
    '<div class="er-shows gr-trmode">' +
      '<button class="er-chk gr-trbtn' + (!GR.hideTr ? ' on' : '') + '" data-gr-tr="show"><span class="er-chk-top"><i class="er-chk-box">✓</i></span><small>Показывать сразу</small></button>' +
      '<button class="er-chk gr-trbtn' + (GR.hideTr ? ' on' : '') + '" data-gr-tr="hide"><span class="er-chk-top"><i class="er-chk-box">✓</i></span><small>Спрятать за подсказку (+1 ошибка)</small></button>' +
    '</div>' +
    '<p class="er-recz">🏆 Лучший результат: <b>' + (GR.rec ? GR.rec + ' очков' : 'пока нет') + '</b> · 🎁 наград: <b>' + awards(stt, 'gram') + '</b></p>' +
    '<div class="gr-list-h">Структуры ' + grDiffInfo(cur).name + ' <small>(' + list.length + ' шт. — нажми, чтобы открыть теорию)</small></div>' +
    '<div class="gr-list" id="grList">';
  for(i = 0; i < list.length; i++){
    var s = list[i], ss = grStructSents(s.id), wn = grWeakWeight(stt, s.id);
    h += '<button class="gr-item' + (GR.structId === s.id ? ' on' : '') + '" data-gr-struct="' + esc(s.id) + '" type="button">' +
      '<span class="gr-item-main"><b>' + esc(s.g) + '</b><small>' + esc(s.f) + '</small></span>' +
      '<span class="gr-item-meta">' + ss.length + ' предл.' + (wn ? '<i class="gr-item-weak">⚠ ' + wn + '</i>' : '') + ' ›</span></button>';
  }
  h += '</div></div>';
  st.innerHTML = h;
  grPaintStat();
  try{ window.scrollTo(0, 0); }catch(e){}
}
function grOpenStruct(id){
  if(!GR) return;
  var s = grStructById(id);
  if(!s) return;
  GR.structId = id;
  var st = loadState(); st.grStruct = id; saveState(st);
  grDetailPaint();
  try{ window.scrollTo(0, 0); }catch(e){}
}
function grDetailPaint(){
  if(!GR) return;
  var st = document.getElementById('grStage');
  if(!st) return;
  var s = grStructById(GR.structId);
  if(!s){ grIntroPaint(); return; }
  GR.stage = 'detail';
  var df = grInfoLv(s.lv), ss = grStructSents(s.id), stt = loadState(), weak = grWeakWeight(stt, s.id);
  var insN = 0, i;
  for(i = 0; i < ss.length; i++) insN += grInsertTargets(ss[i]).length;
  var h = '<div class="gr-detail">';
  h += '<div class="gr-dtop"><button class="tr-endbtn" data-gr="intro" type="button">← К структурам</button>' +
       '<span class="gr-dlvl">' + df.ico + ' HSK ' + s.lv + '</span></div>';
  h += '<div class="gr-dcard"><div class="gr-st-name">' + esc(s.g) + '</div>' +
       '<div class="gr-st-form">' + esc(s.f) + '</div><div class="gr-st-mean">' + esc(s.m) + '</div></div>';
  h += '<div class="gr-theory"><div class="gr-th-h">📖 Теория</div>' +
       '<div class="gr-th-t">' + esc(s.t || 'Теория для этой структуры скоро появится.') + '</div>' +
       (s.e ? '<div class="gr-th-e"><b>⚠ Частая ошибка:</b> ' + esc(s.e) + '</div>' : '') +
       (weak ? '<div class="gr-th-weak">🧠 Ошибок по структуре: <b>' + weak + '</b></div>' : '') + '</div>';
  h += '<div class="gr-ex"><div class="gr-th-h">💬 Примеры (' + ss.length + ')</div>';
  for(i = 0; i < ss.length; i++){
    var x = ss[i];
    h += '<div class="gr-ex-item"><div class="gr-ex-zh"><button class="gr-say gr-ex-say" data-gr="sayex" data-idx="' + x.idx + '" type="button" aria-label="Прослушать" title="Прослушать">🔊</button>' +
         '<span>' + esc(x.b.join('')) + '</span></div>' +
         '<div class="gr-ex-py">' + esc(x.p) + '</div>' +
         '<div class="gr-ex-ru">' + esc(x.r) + '</div></div>';
  }
  h += '</div>';
  h += '<div class="gr-modes-h">Выбери тренировку:</div><div class="gr-modes">' +
       '<button class="gr-mode gr-mode-build" data-gr-mode="build" type="button"><b>🧱 Собрать предложение</b><small>кубики со словами · ' + ss.length + ' зад.</small></button>' +
       '<button class="gr-mode gr-mode-find" data-gr-mode="find" type="button"><b>🔍 Найти ошибку</b><small>слово не на своём месте · ' + ss.length + ' зад.</small></button>' +
       '<button class="gr-mode gr-mode-insert" data-gr-mode="insert" type="button"><b>✏️ Вставь слово</b><small>выбери пропущенное из 4 · ' + insN + ' зад.</small></button>' +
       '</div>';
  h += '<div class="tr-finrow"><button class="tr-endbtn" data-gr="intro" type="button">← К структурам HSK ' + s.lv + '</button></div></div>';
  st.innerHTML = h;
  grPaintStat();
}
function grRunReset(){
  GR.stage = 'play'; GR.qi = 0; GR.score = 0; GR.ok = 0; GR.bad = 0; GR.moves = 0; GR.awGot = 0;
  GR.saved = false; GR.over = false; GR.lock = false;
  var stR = loadState(); GR.rec = (stR.rec && stR.rec.gram) || 0;
  if(GR.timer){ clearTimeout(GR.timer); GR.timer = 0; }
}
function grStartMode(mode){
  if(!GR || !GR.structId) return;
  var s = grStructById(GR.structId);
  if(!s) return;
  GR.mode = (mode === 'find' || mode === 'insert') ? mode : 'build';
  GR.mix = false;
  GR.qs = grStructQuestions(s.id, GR.mode);
  var stt = loadState(); stt.grMode = GR.mode; stt.grStruct = s.id; saveState(stt);
  grRunReset();
  if(!GR.qs.length){ grFinish(); return; }
  grNext();
  try{ window.scrollTo(0, 0); }catch(e){}
}
function grStart(){
  if(!GR) return;
  GR.mode = 'build'; GR.mix = true; GR.structId = null;
  GR.qs = grPickQuestions(GR.diff);
  grRunReset();
  if(!GR.qs.length){ grFinish(); return; }
  grNext();
  try{ window.scrollTo(0, 0); }catch(e){}
}
function grAgain(){
  if(!GR) return;
  if(GR.mix) grStart(); else grStartMode(GR.mode);
}
function grCloneSent(x, mode){
  return {idx:x.idx, id:x.id, lv:x.lv, st:x.st, b:x.b, p:x.p, r:x.r, mode:mode};
}
function grStructQuestions(id, mode){
  var ss = grStructSents(id), out = [], i, k, q;
  for(i = 0; i < ss.length; i++){
    if(mode === 'insert'){
      var tg = grInsertTargets(ss[i]);
      for(k = 0; k < tg.length; k++){ q = grCloneSent(ss[i], 'insert'); q._ri = tg[k]; out.push(q); }
    }else if(mode === 'find'){
      out.push(grCloneSent(ss[i], 'find'));
    }else{
      out.push(grCloneSent(ss[i], 'build'));
    }
  }
  return shuffle(out);
}
function grInsertTargets(x){
  var b = x.b || [], mk = (x.st && x.st.mk) || [], i, k, out = [], first = -1, bestLen = -1, content = [];
  for(i = 0; i < b.length; i++){ if(b[i].length === 1 && GR_PUNCT.indexOf(b[i]) >= 0) continue; content.push(i); }
  for(i = 0; i < content.length && first < 0; i++){
    var bi = content[i], t = b[bi];
    for(k = 0; k < mk.length; k++) if(mk[k] && t.indexOf(mk[k]) >= 0){ first = bi; break; }
  }
  if(first < 0){
    for(i = 0; i < content.length; i++){ var idx = content[i]; if(b[idx].length > bestLen){ bestLen = b[idx].length; first = idx; } }
  }
  if(first < 0) return out;
  out.push(first);
  for(i = 0; i < content.length; i++){
    var id2 = content[i];
    if(id2 === first || b[id2] === b[first]) continue;
    out.push(id2); break;
  }
  return out;
}
function grInsertOptions(q){
  var ans = q.answer, opts = [ans], seen = {}, i, j, w;
  seen[ans] = 1;
  var cand = shuffle(GR_DISTRACT.slice());
  var all = grAll();
  for(i = 0; i < all.length && i < 80; i++){
    if(all[i].lv !== q.lv) continue;
    var bb = all[i].b;
    for(j = 0; j < bb.length; j++){ w = bb[j]; if(w && w.length > 1 && !seen[w]) cand.push(w); }
  }
  var same = [], other = [];
  for(i = 0; i < cand.length; i++){
    w = cand[i];
    if(!w || seen[w]) continue;
    if(w.length === 1 && GR_PUNCT.indexOf(w) >= 0) continue;
    if(w.length === ans.length) same.push(w); else other.push(w);
  }
  same = shuffle(same); other = shuffle(other);
  var merged = same.concat(other);
  for(i = 0; i < merged.length && opts.length < 4; i++){
    w = merged[i];
    if(seen[w]) continue;
    seen[w] = 1; opts.push(w);
  }
  return shuffle(opts);
}
var GR_FIND_FIX = {
  '虽然天气很冷，但是我们还是去跑步了。': [['跑步','了']],
  '要是明天下雨，我们就不去了。': [['去','了']],
  '从明天起，我要每天跑步。': [['每天','跑步'],['从','明天']],
  '这个计划我觉得不太现实。': [['太','现实']],
  '我马上就来。': [['就','来']],
  '他看起来三十岁上下。': [['看起来','三十岁'],['三十岁','上下']],
  '穿红衣服的是我妹妹。': [['我','妹妹'],['是','我']],
  '她激动得说不出话来。': [['她','激动'],['激动','得']],
  '我受不了这么吵的声音。': [['这么','吵'],['吵','的']],
  '这次活动由三个部分组成。': [['三个','部分'],['由','三个']],
  '他买了很多吃的。': [['买','了'],['他','买']],
  '孩子一会儿哭，一会儿笑。': [['孩子','哭']],
  '他天天早上跑步。': [['早上','跑步']]
};
function grFindIsP(t){ return t.length === 1 && GR_PUNCT.indexOf(t) >= 0; }
function grFindLooksQ(x){
  if(/^(这|那|哪|每|各|第)/.test(x) && x.length <= 4) return true;
  return /^[0-9一二两三四五六七八九十百千万几半]+(个|本|杯|只|位|条|张|件|次|遍|场|顿|番|年|天|月|日|岁|块|元|毛|点|些|样|起|班|步|句|篇|封|辆|台|部|双|对|群|批|套|座|间|层|门|项|份|首|支|根|棵|朵|把|碗|盘|瓶|盒|包|袋|斤|米|度|倍|成|页|周|晚|刻|分|秒|下|声|回|趟|阵|片|段|章|节|课|题|字|词|人|家|国)$/.test(x);
}
function grFindLooksTime(x){
  return /^(每天|天天|明天|今天|昨天|今年|明年|去年|早上|晚上|上午|下午|中午|现在|以后|以前|周末|小时|一会儿|最近|平时|经常|有时|偶尔|明天早上|八点)/.test(x);
}
var GR_FIND_FUNC = {'不':1,'没':1,'太':1,'很':1,'都':1,'也':1,'就':1,'才':1,'还':1,'又':1,'再':1,'马上':1,'已经':1,'终于':1,'竟然':1,'居然':1,'却':1,'反而':1,'索性':1,'干脆':1,'一直':1,'看起来':1};
function grFindSafe(b, i, j){
  if(i < 0 || j < 0 || i >= b.length || j >= b.length || b[i] === b[j]) return false;
  var x = b[i], y = b[j], t = b.slice();
  t[i] = y; t[j] = x;
  if(t.join('') === b.join('')) return false;
  if(x === '了' || x.slice(-1) === '了') return false;
  if(y === '的') return false;
  if(y === '了'){
    if(/(来|去|起来|出来|下来|过来|过去|下去)$/.test(x)) return false;
    if(/^(太|很|非常|不|没|多么?)/.test(x)) return false;
  }
  if(grFindLooksQ(x) || grFindLooksTime(y) || grFindLooksTime(x)) return false;
  if(GR_FIND_FUNC[x] && GR_FIND_FUNC[y]) return false;
  if(/^(不|没|别)$/.test(x) && y.length === 1 && b[j + 1] === '了') return false;
  return true;
}
function grFindResolve(b, pair){
  var wi = [], k, a, c, i, j;
  for(k = 0; k < b.length; k++) if(!grFindIsP(b[k])) wi.push(k);
  for(k = 0; k < wi.length - 1; k++){
    i = wi[k]; j = wi[k + 1];
    if(b[i] === pair[0] && b[j] === pair[1]) return [i, j];
  }
  for(a = 0; a < wi.length; a++) for(c = a + 1; c < wi.length; c++){
    if(b[wi[a]] === pair[0] && b[wi[c]] === pair[1]) return [wi[a], wi[c]];
  }
  return null;
}
function grFindPairs(x){
  var b = x.b, key = b.join(''), out = [], wi = [], i, j, k, pair, r;
  if(GR_FIND_FIX[key]){
    for(k = 0; k < GR_FIND_FIX[key].length; k++){
      r = grFindResolve(b, GR_FIND_FIX[key][k]);
      if(r) out.push(r);
    }
    return out;
  }
  for(k = 0; k < b.length; k++) if(!grFindIsP(b[k])) wi.push(k);
  for(k = wi.length - 2; k >= 0; k--){
    i = wi[k]; j = wi[k + 1];
    if(grFindSafe(b, i, j)) out.push([i, j]);
  }
  return out;
}
function grPrep(q0){
  var q = {idx:q0.idx, id:q0.id, lv:q0.lv, st:q0.st, b:q0.b, p:q0.p, r:q0.r, mode:q0.mode || GR.mode || 'build'};
  q.wrong = {}; q.wrongAny = false; q.hintUsed = false; q.errQ = 0; q.solved = false; q.pts = 0;
  if(q.mode === 'find') return grPrepFind(q);
  if(q.mode === 'insert') return grPrepInsert(q, q0);
  return grPrepBuild(q);
}
function grPrepBuild(q){
  var i, blocks = [], seq = [], answer = [], slotN = 0;
  for(i = 0; i < q.b.length; i++){
    var b = q.b[i];
    if(b.length === 1 && GR_PUNCT.indexOf(b) >= 0){ seq.push({punct:b}); }
    else{
      blocks.push(b);
      seq.push({slot:slotN});
      answer.push(b);
      slotN++;
    }
  }
  var bank = [];
  for(i = 0; i < blocks.length; i++) bank.push({t:blocks[i], extra:false});
  if(grLv(q.lv) >= 5){
    var need = 1 + (Math.random() < 0.5 ? 1 : 0), pool = shuffle(GR_DISTRACT), used = {};
    for(i = 0; i < blocks.length; i++) used[blocks[i]] = 1;
    for(i = 0; i < pool.length && need > 0; i++){
      var w = pool[i];
      if(used[w]) continue;
      used[w] = 1;
      bank.push({t:w, extra:true});
      need--;
    }
  }
  bank = shuffle(bank);
  q.seq = seq; q.slotN = slotN; q.answer = answer; q.bank = bank;
  q.placed = [];
  for(i = 0; i < slotN; i++) q.placed.push(-1);
  q.wrong = {}; q.wrongAny = false; q.hintUsed = false; q.errQ = 0; q.solved = false; q.pts = 0;
  return q;
}
function grPrepFind(q){
  var ps = grFindPairs(q);
  if(!ps.length) ps = [[0, 1]];
  var p = ps[Math.floor(Math.random() * ps.length)] || ps[0];
  q.fi = p[0]; q.fj = p[1];
  q.view = q.b.slice();
  var tmp = q.view[q.fi]; q.view[q.fi] = q.view[q.fj]; q.view[q.fj] = tmp;
  q.wrongBlocks = {};
  return q;
}
function grPrepInsert(q, q0){
  q.removed = q0._ri;
  if(!(q.removed >= 0 && q.removed < q.b.length)) q.removed = 0;
  q.answer = q.b[q.removed];
  q.options = grInsertOptions(q);
  q.picked = -1; q.wrongOpts = {};
  return q;
}
function grNext(){
  if(!GR || GR.over) return;
  if(GR.qi >= GR.qs.length){ grFinish(); return; }
  GR.q = grPrep(GR.qs[GR.qi]);
  GR.lock = false;
  grPaint();
}
function grPlacedSet(q){
  var set = {}, i;
  for(i = 0; i < q.placed.length; i++) if(q.placed[i] >= 0) set[q.placed[i]] = 1;
  return set;
}
function grBlockCls(q, txt){
  var mk = q.st.mk || [], i;
  for(i = 0; i < mk.length; i++) if(mk[i] && txt.indexOf(mk[i]) >= 0) return ' gr-mk';
  return '';
}
function grToastText(q){
  if(!GR) return '';
  var mode = q.mode || 'build';
  if(mode === 'find'){
    if(q.solved) return '🎉 Ошибка найдена! Два слова стояли не на своих местах. Нажми «' + ((GR.qi + 1 >= GR.qs.length) ? 'Итоги партии' : 'Дальше') + '», чтобы продолжить.';
    if(q.wrongAny) return '✗ Это слово стоит на своём месте (+1 ошибка). Попробуй другое.';
    return 'Два соседних слова перепутаны. Нажми на то слово, которое стоит не на своём месте.';
  }
  if(mode === 'insert'){
    if(q.solved) return '🎉 Слово вставлено! Нажми «' + ((GR.qi + 1 >= GR.qs.length) ? 'Итоги партии' : 'Дальше') + '», чтобы продолжить.';
    if(q.wrongAny) return '✗ Не подходит: это слово не из этого предложения (+1 ошибка). Попробуй другой вариант.';
    return 'Выбери пропущенное слово из четырёх вариантов.';
  }
  if(q.solved) return '🎉 Предложение собрано! Нажми «' + ((GR.qi + 1 >= GR.qs.length) ? 'Итоги партии' : 'Дальше') + '», чтобы продолжить.';
  if(q.wrongAny) return '✗ Пока не так: красные блоки стоят не на своих местах (+1 ошибка). Нажми на красный блок, чтобы вернуть его, и попробуй снова.';
  if(q.hintUsed) return '🔑 Перевод открыт (+1 ошибка). Собери предложение по структуре!';
  return 'Перетащи кубики в пустые места или нажимай на них по порядку. Знаки препинания уже стоят на местах.';
}
function grResultHtml(q, qn){
  var h = '<div class="gr-result" id="grResult">' +
    '<div class="gr-res-line"><button class="gr-say" data-gr="say" aria-label="Прослушать" title="Прослушать">🔊</button>' +
    '<span class="gr-res-py">' + esc(q.p) + '</span></div>' +
    '<div class="gr-res-pts">✓ Верно! +' + q.pts + ' очков' + (q.errQ ? ' (ошибок: ' + q.errQ + ')' : ' — без ошибок!') + '</div>';
  if((q.mode === 'find' || q.mode === 'insert') && q.st.e) h += '<div class="gr-res-tip"><b>⚠ Частая ошибка:</b> ' + esc(q.st.e) + '</div>';
  h += '<button class="btn know er-start" data-gr="next" type="button">' + (qn >= GR.qs.length ? '🏁 Итоги партии' : 'Дальше →') + '</button></div>';
  return h;
}
function grPaint(){
  if(!GR || !GR.q) return;
  var q = GR.q, stage = document.getElementById('grStage');
  if(!stage) return;
  var mode = q.mode || 'build';
  var df = grInfoLv(q.lv || grLv(GR.diff)), i, h = '', qn = GR.qi + 1, placedN = 0;
  h += '<div class="gr-board">' +
    '<div class="er-top gr-top"><div class="er-lvl"><span>' + (GR.mix ? 'Партия' : grModeName(mode)) + ' <b>' + qn + '</b>/' + GR.qs.length + ' · ' + df.ico + ' ' + df.name + '</span>' +
      '<span>⭐ <b>' + GR.score + '</b> очков · ✗ <b>' + GR.bad + '</b></span></div></div>';
  h += '<div class="gr-struct"><div class="gr-st-name">' + esc(q.st.g) + '</div>' +
    '<div class="gr-st-form">' + esc(q.st.f) + '</div>' +
    '<div class="gr-st-mean">' + esc(q.st.m) + '</div>';
  var showTr = (mode === 'insert') || !GR.hideTr || q.hintUsed || q.solved;
  if(showTr){
    h += '<div class="gr-tr" id="grTr"><span class="gr-tr-lbl">Перевод:</span> ' + esc(q.r) + '</div>';
  }else{
    h += '<button class="gr-hint" data-gr="hint" type="button">🔑 Показать перевод <small>(+1 ошибка)</small></button>';
  }
  h += '</div>';
  if(mode === 'find'){
    h += '<div class="gr-task">🔍 Найди слово, которое стоит не на своём месте</div>';
    h += '<div class="gr-field gr-find' + (q.solved ? ' gr-solved' : '') + '" id="grField">';
    for(i = 0; i < q.b.length; i++){
      var tok = q.b[i];
      if(tok.length === 1 && GR_PUNCT.indexOf(tok) >= 0){ h += '<span class="gr-punct">' + esc(tok) + '</span>'; continue; }
      var shown = q.solved ? tok : q.view[i];
      var cls2 = 'gr-fblk';
      if(q.solved){ cls2 += ' gr-ok' + ((i === q.fi || i === q.fj) ? ' gr-mk' : ''); }
      else if(q.wrongBlocks[i]) cls2 += ' gr-bad';
      h += '<button class="' + cls2 + '" data-gr-fblk="' + i + '" type="button"' + (q.solved || GR.lock ? ' disabled' : '') + '>' + esc(shown) + '</button>';
    }
    h += '</div>';
    if(q.solved) h += grResultHtml(q, qn);
    else h += '<div class="gr-result gr-result-ok" id="grResult" style="display:none"></div>';
  }else if(mode === 'insert'){
    h += '<div class="gr-task">✏️ Какое слово пропущено?</div>';
    h += '<div class="gr-field gr-ins' + (q.solved ? ' gr-solved' : '') + '" id="grField">';
    for(i = 0; i < q.b.length; i++){
      var tk = q.b[i];
      if(tk.length === 1 && GR_PUNCT.indexOf(tk) >= 0){ h += '<span class="gr-punct">' + esc(tk) + '</span>'; continue; }
      if(i === q.removed){
        if(q.solved) h += '<span class="gr-inslot gr-ok gr-mk">' + esc(q.answer) + '</span>';
        else h += '<span class="gr-inslot gr-empty">___</span>';
      }else{
        h += '<span class="gr-tok">' + esc(tk) + '</span>';
      }
    }
    h += '</div>';
    if(q.solved) h += grResultHtml(q, qn);
    else{
      h += '<div class="gr-opts" id="grOpts">';
      for(i = 0; i < q.options.length; i++){
        var ocls = 'gr-opt' + (q.wrongOpts[i] ? ' gr-bad' : '');
        h += '<button class="' + ocls + '" data-gr-opt="' + i + '" type="button"' + (GR.lock ? ' disabled' : '') + '>' + esc(q.options[i]) + '</button>';
      }
      h += '</div>';
    }
  }else{
    h += '<div class="gr-field' + (q.solved ? ' gr-solved' : '') + '" id="grField">';
    for(i = 0; i < q.seq.length; i++){
      var it = q.seq[i];
      if(it.punct !== undefined){
        h += '<span class="gr-punct">' + esc(it.punct) + '</span>';
      }else{
        var sid = it.slot, bid = q.placed[sid], blk = bid >= 0 ? q.bank[bid] : null, cls = 'gr-slot';
        if(blk){
          cls += ' gr-filled' + (q.solved ? grBlockCls(q, blk.t) : '');
          if(q.solved) cls += ' gr-ok';
          else if(q.wrong[sid]) cls += ' gr-bad';
        }else if(!q.solved){
          cls += ' gr-empty';
        }
        h += '<button class="' + cls + '" data-gr-slot="' + sid + '" type="button"' + (q.solved || GR.lock ? ' disabled' : '') + '>' + (blk ? esc(blk.t) : '') + '</button>';
      }
    }
    h += '</div>';
    if(q.solved){
      h += grResultHtml(q, qn);
    }else{
      for(i = 0; i < q.placed.length; i++) if(q.placed[i] >= 0) placedN++;
      h += '<div class="gr-controls">' +
        '<button class="gr-btn gr-clear" data-gr="clear" type="button"' + (placedN ? '' : ' disabled') + '>↩ Очистить</button>' +
        '<button class="gr-btn gr-check" data-gr="check" type="button"' + (placedN === q.slotN ? '' : ' disabled') + '>✓ Проверить</button>' +
      '</div>';
      var used = grPlacedSet(q), shownN = 0;
      h += '<div class="gr-bank-box"><div class="gr-bank-h">Кубики со словами <small>(перетащи в поле или нажми)</small></div><div class="gr-bank" id="grBank">';
      for(i = 0; i < q.bank.length; i++){
        if(used[i]) continue;
        shownN++;
        h += '<button class="gr-block" data-gr-block="' + i + '" draggable="true" type="button">' + esc(q.bank[i].t) + '</button>';
      }
      if(!shownN) h += '<div class="gr-bank-empty">Все кубики в поле!</div>';
      h += '</div></div>';
    }
  }
  h += '<div class="er-toast gr-toast' + (q.solved ? ' ok' : (q.wrongAny ? ' bad' : '')) + '" id="grToast">' + grToastText(q) + '</div>' +
    '<div class="tr-finrow"><button class="tr-endbtn" data-gr="finish" type="button">🏁 Завершить партию</button></div>' +
  '</div>';
  stage.innerHTML = h;
  grPaintStat();
}
function grSelectBlock(bid){
  if(!GR || GR.over || GR.lock || !GR.q || GR.q.solved || (GR.q.mode || 'build') !== 'build') return;
  var q = GR.q, i, slot = -1;
  if(bid < 0 || bid >= q.bank.length || grPlacedSet(q)[bid]) return;
  for(i = 0; i < q.placed.length; i++) if(q.placed[i] < 0){ slot = i; break; }
  if(slot < 0) return;
  grPlaceAt(slot, bid);
}
function grPlaceAt(slot, bid){
  if(!GR || GR.over || GR.lock || !GR.q || GR.q.solved || (GR.q.mode || 'build') !== 'build') return;
  var q = GR.q, i;
  if(slot < 0 || slot >= q.placed.length || bid < 0 || bid >= q.bank.length) return;
  for(i = 0; i < q.placed.length; i++) if(q.placed[i] === bid) q.placed[i] = -1;
  q.placed[slot] = bid;
  q.wrong = {}; q.wrongAny = false;
  grPaint();
}
function grSlotClick(slot){
  if(!GR || GR.over || GR.lock || !GR.q || GR.q.solved || (GR.q.mode || 'build') !== 'build') return;
  var q = GR.q;
  if(slot < 0 || slot >= q.placed.length || q.placed[slot] < 0) return;
  q.placed[slot] = -1;
  q.wrong = {}; q.wrongAny = false;
  grPaint();
}
function grClear(){
  if(!GR || GR.over || GR.lock || !GR.q || GR.q.solved || (GR.q.mode || 'build') !== 'build') return;
  var q = GR.q, i;
  for(i = 0; i < q.placed.length; i++) q.placed[i] = -1;
  q.wrong = {}; q.wrongAny = false;
  grPaint();
}
function grHint(){
  if(!GR || GR.over || GR.lock || !GR.q || GR.q.solved) return;
  var q = GR.q;
  if(!GR.hideTr || q.hintUsed) return;
  q.hintUsed = true;
  q.errQ++;
  GR.bad++;
  blip(false);
  grPaint();
}
function grCheck(){
  if(!GR || GR.over || GR.lock || !GR.q || GR.q.solved || (GR.q.mode || 'build') !== 'build') return;
  var q = GR.q, i, full = true, allOk = true;
  for(i = 0; i < q.placed.length; i++) if(q.placed[i] < 0){ full = false; break; }
  if(!full) return;
  GR.moves++;
  q.wrong = {};
  for(i = 0; i < q.placed.length; i++){
    var blk = q.bank[q.placed[i]];
    if(!blk || blk.t !== q.answer[i]){ q.wrong[i] = 1; allOk = false; }
  }
  if(allOk){ grSolve(); return; }
  q.wrongAny = true;
  q.errQ++;
  GR.bad++;
  blip(false);
  markWeak('gr:' + q.id, q.st.g + ' (' + q.st.f + ')', 'gram');
  grPaint();
}
function grFindTap(pos){
  if(!GR || GR.over || GR.lock || !GR.q || GR.q.solved || GR.q.mode !== 'find') return;
  var q = GR.q;
  if(pos === q.fi || pos === q.fj){ grSolve(); return; }
  if(q.wrongBlocks[pos]) return;
  q.wrongBlocks[pos] = 1;
  q.wrongAny = true;
  q.errQ++;
  GR.bad++;
  blip(false);
  markWeak('gr:' + q.id, q.st.g + ' (' + q.st.f + ')', 'gram');
  grPaint();
}
function grInsertPick(oi){
  if(!GR || GR.over || GR.lock || !GR.q || GR.q.solved || GR.q.mode !== 'insert') return;
  var q = GR.q;
  if(oi < 0 || oi >= q.options.length || q.wrongOpts[oi]) return;
  if(q.options[oi] === q.answer){ q.picked = oi; grSolve(); return; }
  q.wrongOpts[oi] = 1;
  q.wrongAny = true;
  q.errQ++;
  GR.bad++;
  blip(false);
  markWeak('gr:' + q.id, q.st.g + ' (' + q.st.f + ')', 'gram');
  grPaint();
}
function grSolve(){
  if(!GR || !GR.q || GR.q.solved) return;
  var q = GR.q;
  GR.ok++;
  q.pts = Math.max(2, 10 - 2 * q.errQ);
  q.solved = true;
  GR.lock = true;
  GR.score += q.pts;
  blip(true);
  try{ A.speak(q.b.join(''), 'cn'); }catch(e){}
  var awTotal = Math.floor(GR.ok / GR_AWARD_STEP);
  if(awTotal > GR.awGot){ addAward('gram', awTotal - GR.awGot); GR.awGot = awTotal; }
  grPaint();
}
function grNextQ(){
  if(!GR || GR.over || !GR.q || !GR.q.solved) return;
  GR.qi++;
  if(GR.qi >= GR.qs.length){ grFinish(); return; }
  GR.lock = false;
  grNext();
}
function grFinish(){
  if(!GR || GR.over) return;
  var sv = grSaveRun();
  GR.over = true; GR.lock = true; GR.stage = 'fin';
  if(GR.timer){ clearTimeout(GR.timer); GR.timer = 0; }
  var st = loadState(), best = sv ? sv.best : ((st.rec && st.rec.gram) || 0), isRec = sv ? sv.isRec : false;
  var g = (sv && sv.g) || ((st.gs && st.gs.gram) || {});
  var weak = weakTop(st, 4);
  var weakTxt = weak.length ? '<div class="mg-weak">🧠 Слабые места: ' + weak.map(function(x){ return esc(x.label) + ' ×' + x.n; }).join(' · ') + '</div>' : '';
  var aw = GR.awGot || 0, total = GR.qs.length || GR_QS;
  var stage = document.getElementById('grStage');
  var s = (!GR.mix && GR.structId) ? grStructById(GR.structId) : null;
  var df = s ? grInfoLv(s.lv) : grDiffInfo(GR.diff);
  var title = GR.mix ? '🏗️ Партия собрана!' : '🏗️ Структура отработана!';
  var info;
  if(s){
    info = df.ico + ' ' + df.name + ' · <b>' + esc(s.g) + '</b> (' + esc(s.f) + ')' +
      '<br>' + grModeName(GR.mode) + ' · заданий: <b>' + GR.ok + '</b> из ' + total;
  }else{
    info = df.ico + ' Сложность: <b>' + df.name + '</b> (' + df.sub + ')' +
      '<br>предложений: <b>' + GR.ok + '</b> из ' + total;
  }
  if(stage){
    stage.innerHTML = '<div class="mg-fin er-fin"><h3>' + title + '</h3>' +
      '<p>' + info +
      '<br>⭐ Очки: <b>' + GR.score + '</b> из ' + (total * 10) +
      '<br>Ошибок и подсказок: <b>' + GR.bad + '</b> · точность: <b>' + accPct(g) + '%</b>' +
      (GR.mode !== 'insert' && GR.hideTr ? '<br>🙈 Перевод был спрятан за подсказкой (+1 ошибка за каждую)' : '') +
      '<br>' + (aw > 0 ? '🎁 Наград получено: <b>+' + aw + '</b> (по одной за каждые ' + GR_AWARD_STEP + ' верных заданий)' : 'Выполни ' + GR_AWARD_STEP + ' задания — получишь награду 🎁') +
      '<br>🏆 Лучший результат: <b>' + best + ' очков</b>' + (isRec ? ' — новый!' : '') + '</p>' + weakTxt +
      '<div class="row2"><button class="btn know" data-gr="again" type="button">Ещё раз</button>' +
      (s ? '<button class="btn" data-gr="detail" type="button">К структуре</button>' : '') +
      '<button class="btn" data-gr="intro" type="button">Сменить сложность</button>' +
      '<button class="btn" data-go="scr-games" type="button">В меню</button></div></div>';
  }
  grPaintStat();
  fanfare();
}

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
    rows.push({ico:'💬', name:'Диалог-квест (CN)', val:rec.dlg || 0,
               sub: statSub('очков · рекорд', 'dlg', gs) + ' · 🎁 наград: ' + awards(st, 'dlg')});
    rows.push({ico:'🕵️', name:'Детектив (CN)', val:detAwards(st),
               sub: statSub('🎁 дел раскрыто', 'det', gs)});
    rows.push({ico:'👹', name:'Карточки-боссы (CN/JP/KR)', val:rec.boss || 0,
               sub: statSub('очков · рекорд', 'boss', gs) + ' · ⚔️ побед: ' + (function(){ var n = 0; for(var bi = 0; bi < BOSSES.length; bi++) if(awards(st, 'boss' + BOSSES[bi].id)) n++; return n; })() + '/' + BOSSES.length});
    rows.push({ico:'👂', name:'Аудирование-реакция (CN)', val:rec.ear || 0,
               sub: statSub('очков · рекорд', 'ear', gs) + ' · 🎁 наград: ' + awards(st, 'ear')});
    rows.push({ico:'🧱', name:'Слово-дженга (CN)', val:rec.jenga || 0,
               sub: statSub('блоков · рекорд', 'jenga', gs) + ' · 🎁 наград: ' + awards(st, 'jenga')});
    rows.push({ico:'🎯', name:'Трио (CN)', val:rec.trio || 0,
               sub: statSub('троек за партию · рекорд', 'trio', gs) + ' · 🎁 наград: ' + awards(st, 'trio')});
    rows.push({ico:'🏗️', name:'Строитель грамматических структур (CN)', val:rec.gram || 0,
               sub: statSub('очков за партию · рекорд', 'gram', gs) + ' · 🎁 наград: ' + awards(st, 'gram')});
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
    }else if(v === 'dlg'){
      startDlg();
      A.show('scr-dlg');
    }else if(v === 'det'){
      renderDetMenu();
      A.show('scr-det');
    }else if(v === 'boss'){
      startBoss();
      A.show('scr-boss');
    }else if(v === 'ear'){
      startEar();
      A.show('scr-ear');
    }else if(v === 'jenga'){
      startJenga();
      A.show('scr-jenga');
    }else if(v === 'trio'){
      startTrio();
      A.show('scr-trio');
    }else if(v === 'gram'){
      startGram();
      A.show('scr-gram');
    }
    return;
  }
  // выбор сложности в прыжках
  var jdb = t.closest('[data-jz-diff]');
  if(jdb){
    jzSetDiff(jdb.getAttribute('data-jz-diff'));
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
  // «Диалог-квест»
  var dlgO = t.closest('[data-dlg-opt]');
  if(dlgO){ dlgClick(+dlgO.getAttribute('data-dlg-opt')); return; }
  var dlgB = t.closest('[data-dlg]');
  if(dlgB){
    var dlgAct = dlgB.getAttribute('data-dlg');
    if(dlgAct === 'again') startDlg();
    else if(dlgAct === 'say') dlgSpeakNpc();
    return;
  }
  // «Детектив»
  var dtC = t.closest('[data-dt-case]');
  if(dtC){ detStart(+dtC.getAttribute('data-dt-case')); return; }
  var dtP = t.closest('[data-dt-place]');
  if(dtP){ detOpenPlace(+dtP.getAttribute('data-dt-place')); return; }
  var dtO = t.closest('[data-dt-opt]');
  if(dtO){ detClickOpt(+dtO.getAttribute('data-dt-opt')); return; }
  var dtS = t.closest('[data-dt-susp]');
  if(dtS){ detPickSuspect(dtS.getAttribute('data-dt-susp')); return; }
  var dtW = t.closest('[data-dt-why]');
  if(dtW){ detClickWhy(+dtW.getAttribute('data-dt-why')); return; }
  var dtB = t.closest('[data-dt]');
  if(dtB){
    var dtAct = dtB.getAttribute('data-dt');
    if(dtAct === 'list'){ renderDetMenu(); }
    else if(dtAct === 'accuse'){ detAccuse(); }
    else if(dtAct === 'places'){ if(DT){ DT.place = -1; DT.showTr = false; detPaint(); } }
    else if(dtAct === 'again'){ if(DT) detStart(DT.ci); }
    else if(dtAct === 'say'){ detClueSound(); }
    return;
  }
  // «Карточки-боссы»
  var bsL = t.closest('[data-bs-lang]');
  if(bsL){
    if(BS && BS.menu){
      BS.lang = bsL.getAttribute('data-bs-lang');
      var stBs = loadState(); stBs.bsLang = BS.lang; saveState(stBs);
      bossMenuPaint();
    }
    return;
  }
  var bsF = t.closest('[data-bs-fight]');
  if(bsF){ if(BS && BS.menu) bossFight(+bsF.getAttribute('data-bs-fight')); return; }
  var bsO = t.closest('[data-bs-opt]');
  if(bsO){ bossAnswer(+bsO.getAttribute('data-bs-opt')); return; }
  var bsB = t.closest('[data-bs]');
  if(bsB){
    var bsAct = bsB.getAttribute('data-bs');
    if(bsAct === 'say'){ bossSpeak(); }
    else if(bsAct === 'menu'){
      if(BS){
        if(BS.timer){ clearTimeout(BS.timer); BS.timer = 0; }
        BS.over = false; BS.fin = false; BS.menu = true; BS.cur = null; BS.lock = true;
        bossMenuPaint();
      }
    }else if(bsAct === 'again'){
      if(BS && BS.bossIdx !== null && BS.bossIdx !== undefined) bossFight(BS.bossIdx);
    }
    return;
  }
  // «Аудирование-реакция»
  var erO = t.closest('[data-er-opt]');
  if(erO){ earClickDoor(+erO.getAttribute('data-er-opt')); return; }
  var erD = t.closest('[data-er-diff]');
  if(erD){
    if(ER && ER.stage === 'intro'){
      ER.diff = earDiff(erD.getAttribute('data-er-diff'));
      var stEr = loadState(); stEr.erDiff = ER.diff; saveState(stEr);
      // при смене сложности сбрасываем кэш текущего пула не нужно — пулы кэшируются по ключу
      earIntroPaint();
    }
    return;
  }
  var erS = t.closest('[data-er-show]');
  if(erS){
    if(ER && ER.stage === 'intro'){
      var skey = erS.getAttribute('data-er-show');
      if(skey === 'zh' || skey === 'py' || skey === 'ru'){
        var nshow = earShow(ER.show);
        nshow[skey] = !nshow[skey];
        // хотя бы одно из трёх должно остаться видимым на дверях
        if(nshow.zh || nshow.py || nshow.ru){
          ER.show = nshow;
          var stSh = loadState(); stSh.erShow = nshow; saveState(stSh);
          earIntroPaint();
        }
      }
    }
    return;
  }
  var erB = t.closest('[data-er]');
  if(erB){
    var erAct = erB.getAttribute('data-er');
    if(erAct === 'start'){ earStart(); }
    else if(erAct === 'again'){ startEar(); earStart(); }
    else if(erAct === 'intro'){ startEar(); }
    else if(erAct === 'say'){ if(ER && ER.q && !ER.q.answered) A.speak(wChars(ER.q.w), 'cn'); }
    return;
  }
  // «Слово-дженга»
  var jgO = t.closest('[data-jg-opt]');
  if(jgO){ jgAnswer(+jgO.getAttribute('data-jg-opt')); return; }
  var jgD = t.closest('[data-jg-diff]');
  if(jgD){
    if(JG && JG.stage === 'intro'){
      JG.diff = jgDiff(jgD.getAttribute('data-jg-diff'));
      var stJg = loadState(); stJg.jgDiff = JG.diff; saveState(stJg);
      jgIntroPaint();
    }
    return;
  }
  var jgB = t.closest('[data-jg]');
  if(jgB){
    var jgAct = jgB.getAttribute('data-jg');
    if(jgAct === 'start'){ jgStart(); }
    else if(jgAct === 'again'){ jgStart(); }
    else if(jgAct === 'intro'){ startJenga(); }
    else if(jgAct === 'say'){ if(JG && JG.q && !JG.q.answered) A.speak(wChars(JG.q.w), 'cn'); }
    return;
  }
  // «Трио»
  var trP = t.closest('[data-tr-pick]');
  if(trP){
    trPick(trP.getAttribute('data-tr-pick'), +trP.getAttribute('data-tr-w'));
    return;
  }
  var trD = t.closest('[data-tr-diff]');
  if(trD){
    if(TR && TR.stage === 'intro'){
      TR.diff = trDiff(trD.getAttribute('data-tr-diff'));
      var stTr = loadState(); stTr.trDiff = TR.diff; saveState(stTr);
      trIntroPaint();
    }
    return;
  }
  var trB = t.closest('[data-tr]');
  if(trB){
    var trAct = trB.getAttribute('data-tr');
    if(trAct === 'start' || trAct === 'again'){ trStart(); }
    else if(trAct === 'intro'){ startTrio(); }
    else if(trAct === 'finish'){ trFinish(); }
    return;
  }
  // «Строитель грамматических структур»
  var grD = t.closest('[data-gr-diff]');
  if(grD){
    if(GR && GR.stage === 'intro'){
      GR.diff = grDiff(grD.getAttribute('data-gr-diff'));
      var stGr = loadState(); stGr.grDiff = GR.diff; saveState(stGr);
      grIntroPaint();
    }
    return;
  }
  var grT = t.closest('[data-gr-tr]');
  if(grT){
    if(GR && GR.stage === 'intro'){
      GR.hideTr = grT.getAttribute('data-gr-tr') === 'hide';
      var stGrT = loadState(); stGrT.grHide = GR.hideTr; saveState(stGrT);
      grIntroPaint();
    }
    return;
  }
  var grContBtn = t.closest('[data-gr-cont]');
  if(grContBtn){
    if(GR && GR.stage === 'intro') grOpenStruct(grContBtn.getAttribute('data-gr-cont'));
    return;
  }
  var grStructBtn = t.closest('[data-gr-struct]');
  if(grStructBtn){
    if(GR && GR.stage === 'intro') grOpenStruct(grStructBtn.getAttribute('data-gr-struct'));
    return;
  }
  var grModeBtn = t.closest('[data-gr-mode]');
  if(grModeBtn){
    if(GR && GR.stage === 'detail') grStartMode(grModeBtn.getAttribute('data-gr-mode'));
    return;
  }
  var grFindB = t.closest('[data-gr-fblk]');
  if(grFindB){ grFindTap(+grFindB.getAttribute('data-gr-fblk')); return; }
  var grOptB = t.closest('[data-gr-opt]');
  if(grOptB){ grInsertPick(+grOptB.getAttribute('data-gr-opt')); return; }
  var grBlk = t.closest('[data-gr-block]');
  if(grBlk){ grSelectBlock(+grBlk.getAttribute('data-gr-block')); return; }
  var grSlot = t.closest('[data-gr-slot]');
  if(grSlot){ grSlotClick(+grSlot.getAttribute('data-gr-slot')); return; }
  var grB = t.closest('[data-gr]');
  if(grB){
    var grAct = grB.getAttribute('data-gr');
    if(grAct === 'start'){ grStart(); }
    else if(grAct === 'again'){ grAgain(); }
    else if(grAct === 'intro'){ startGram(); }
    else if(grAct === 'detail'){ grDetailPaint(); }
    else if(grAct === 'finish'){ grFinish(); }
    else if(grAct === 'hint'){ grHint(); }
    else if(grAct === 'clear'){ grClear(); }
    else if(grAct === 'check'){ grCheck(); }
    else if(grAct === 'next'){ grNextQ(); }
    else if(grAct === 'say'){ if(GR && GR.q) A.speak(GR.q.b.join(''), 'cn'); }
    else if(grAct === 'sayex'){
      var exIdx = +grB.getAttribute('data-idx'), exAll = grAll(), exJ;
      for(exJ = 0; exJ < exAll.length; exJ++) if(exAll[exJ].idx === exIdx){ A.speak(exAll[exJ].b.join(''), 'cn'); break; }
    }
    return;
  }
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

/* ---- перетаскивание слов в «Одень героя», «Лунки тем» и «Строитель грамматики» ---- */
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
    return;
  }
  var gb = e.target && e.target.closest && e.target.closest('[data-gr-block]');
  if(gb && GR && GR.stage === 'play' && !GR.over && !GR.lock && GR.q && !GR.q.solved){
    GR.dragId = +gb.getAttribute('data-gr-block');
    try{ e.dataTransfer.setData('text/plain', 'gr:' + GR.dragId); e.dataTransfer.effectAllowed = 'move'; }catch(err){}
  }
});
document.addEventListener('dragover', function(e){
  if(H && !H.over){
    var hh = e.target && e.target.closest && e.target.closest('[data-th-hole]');
    if(hh && !hh.classList.contains('th-done')) e.preventDefault();
  }
  if(GR && GR.stage === 'play' && !GR.over && !GR.lock && GR.q && !GR.q.solved){
    var gs = e.target && e.target.closest && e.target.closest('[data-gr-slot]');
    if(gs) e.preventDefault();
  }
  if(!DR) return;
  var s = e.target && e.target.closest && e.target.closest('[data-dr-slot]');
  if(s && !s.classList.contains('dr-filled')) e.preventDefault();
});
document.addEventListener('drop', function(e){
  if(GR && GR.stage === 'play' && !GR.over && !GR.lock && GR.q && !GR.q.solved){
    var gsl = e.target && e.target.closest && e.target.closest('[data-gr-slot]');
    if(gsl){
      e.preventDefault();
      var gid = GR.dragId;
      try{ var graw = e.dataTransfer.getData('text/plain') || ''; if(graw.indexOf('gr:') === 0) gid = +graw.slice(3); }catch(err){}
      GR.dragId = null;
      if(gid !== null && gid !== undefined && !isNaN(gid)) grPlaceAt(+gsl.getAttribute('data-gr-slot'), gid);
      return;
    }
  }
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
  if(id !== 'scr-dlg') stopDlg();
  if(id !== 'scr-det') stopDet();
  if(id !== 'scr-boss') stopBoss();
  if(id !== 'scr-ear') stopEar();
  if(id !== 'scr-jenga') stopJenga();
  if(id !== 'scr-trio') stopTrio();
  if(id !== 'scr-gram') stopGram();
  if(id !== 'scr-puzzle' && P && !P.done) P = null;
  return origShow.apply(this, arguments);
};

})();
