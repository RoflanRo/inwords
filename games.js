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

var ALPHABETS = {
  hira: {name:'Хирагана', sub:'японский · чтение', lang:'ja', flag:'flags/jp.png', glyphs:function(x){ return x.h; }, items:KANA},
  kata: {name:'Катакана', sub:'японский · чтение', lang:'ja', flag:'flags/jp.png', glyphs:function(x){ return x.k; }, items:KANA},
  hang: {name:'Хангыль',  sub:'корейский · названия букв + звук', lang:'ko', flag:'flags/kr.png', glyphs:function(x){ return x.g; }, items:HANGUL,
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
  return {kind:kind, prompt:prompt, what:what, big:big, rom:rom, opts:opts, answer:answer, item:w};
}
function makeQuestionOld(alpha){ /* не используется */ return null; }

/* HSK-вопрос: переиспользуем генератор экзамена из hsk.js (A.makeQ).
   Секции только l/r (письмо wo/wt в пазл не годятся). */
function makeHskQuestion(){
  var lv = P.lv, used = P.used;
  var sec = (Math.random() < 0.65) ? 'r' : 'l';
  var type;
  if(sec === 'r'){ type = ['rt','ri','rs','rf'][Math.floor(Math.random()*4)]; }
  else { type = ['lw','lz','ls'][Math.floor(Math.random()*3)]; }
  var q = A.makeQ(sec, type, lv, used);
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
      (function(a){ setTimeout(function(){ A.speak(a, 'cn'); }, 200); })(P.q.audio);
    }else{
      big.textContent = P.q.big;
      big.className = 'pz-big' + (String(P.q.big || '').length > 14 ? ' pz-sent' : '');
    }
    pin.textContent = P.q.pin || '';
  }else{
    big.innerHTML = esc(P.q.big) + (P.q.rom ? '<i class="pz-rom">' + esc(P.q.rom) + '</i>' : '');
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
  if(!P) return;
  P.done = true;
  var st = loadState();
  st.awards = st.awards || {};
  st.awards[P.key] = (st.awards[P.key] || 0) + 1;
  st.parties = (st.parties || 0) + 1;
  saveState(st);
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
  var h = '<div class="gz-cards">' +
    '<button class="gz-card" data-gz="alphabet"><span class="gz-ico">🔤</span>' +
    '<b>Пазлы-алфавиты</b><small>японский · корейский — собери картинку</small>' +
    '<em>🎁 наград: ' + total + '</em></button>' +
    '<button class="gz-card" data-gz="hskpz"><span class="gz-ico">🧩</span>' +
    '<b>Пазлы HSK</b><small>китайский · уровни 1–6 — собери картинку</small>' +
    '<em>🎁 наград: ' + hskTotal + '</em></button>' +
    '<button class="gz-card gz-soon"><span class="gz-ico">🏃</span>' +
    '<b>Прыжки</b><small>прыгай к правильному ответу — скоро</small></button>' +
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

/* ---------------- статистика мини-игр (для экрана «Статистика») ---------------- */
window.INWORDS_GAMES = {
  /* возвращает строки: {ico, name, val, sub} */
  stats: function(){
    var st = loadState(), rows = [], lv, hsk = 0;
    rows.push({ico:'🔤', name:'Пазлы-алфавиты · Хирагана (JP)', val:awards(st,'hira'), sub:'🎁 наград собрано'});
    rows.push({ico:'🔤', name:'Пазлы-алфавиты · Катакана (JP)', val:awards(st,'kata'), sub:'🎁 наград собрано'});
    rows.push({ico:'🔤', name:'Пазлы-алфавиты · Хангыль (KR)',  val:awards(st,'hang'), sub:'🎁 наград собрано'});
    for(lv=1; lv<=6; lv++) hsk += awards(st, 'hsk'+lv);
    rows.push({ico:'🧩', name:'Пазлы HSK · уровни 1–6 (CN)',    val:hsk, sub:'🎁 наград собрано'});
    rows.push({ico:'🎮', name:'Партий в игровом зале всего',    val:st.parties||0, sub:'сыграно партий'});
    /* сюда же будут добавляться: Прыжки (рекорд высоты), Змейка, Сопоставление и др. */
    return rows;
  }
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
    }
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
    }
    return;
  }
  var opt = t.closest('.pz-opt');
  if(opt && P && !P.done){
    answerPuzzle(+opt.getAttribute('data-opt'), opt);
    return;
  }
  // подсветка пунктов главного меню зала при входе
  if(t.closest && t.closest('[data-go="scr-games"]')){ renderGamesMenu(); }
});

/* при первом показе экранов — отрисовка (на случай прямого перехода) */
var origShow = A.show;
A.show = function(id){
  if(id === 'scr-games') renderGamesMenu();
  if(id === 'scr-alphabet') renderAlphabetMenu();
  if(id === 'scr-hskpz') renderHskPzMenu();
  return origShow.apply(this, arguments);
};

})();
