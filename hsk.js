/* hsk.js — пробный тест HSK 3.0 (уровни 1–6) в формате настоящего экзамена.
   Секции 听力 → 阅读 → 书写, общий таймер, бланк в стиле答题卡,
   боковая панель-карточка слова (клик / выделение мышкой / разбор ошибки),
   тренировка слабых слов после теста.
   Данные: window.INWORDS_DATA (слова с полем l = уровень 1..6). */
(function(){
'use strict';
var A = window.HSKAPI;
if(!A){ return; }
var D = A.D;
var esc = A.esc;

/* ---------- конфигурация уровней (официальная структура HSK 3.0) ---------- */
var CFG = {
  1:{l:20, r:20, w:0,  min:40,  lm:12, rm:20, wm:0},
  2:{l:25, r:25, w:10, min:60,  lm:17, rm:25, wm:10},
  3:{l:30, r:30, w:10, min:83,  lm:23, rm:30, wm:20},
  4:{l:32, r:32, w:6,  min:85,  lm:20, rm:30, wm:25},
  5:{l:35, r:35, w:2,  min:110, lm:25, rm:35, wm:40},
  6:{l:40, r:40, w:2,  min:125, lm:30, rm:40, wm:45}
};
var LETTERS = ['A','B','C','D','E','F'];
var PASS_PCT = 60;                       // официальный порог не опубликован — условный
var SECS_CN = {l:'一、听力', r:'二、阅读', w:'三、书写'};
var SECS_RU = {l:'Аудирование', r:'Чтение', w:'Письмо'};

/* ---------- индексы слов ---------- */
var BY_N = {};
(function(){
  for(var ti=0; ti<D.topics.length; ti++){
    var ws = D.topics[ti].w;
    for(var i=0; i<ws.length; i++){ BY_N[ws[i].n] = ws[i]; }
  }
})();

var DICT = {};   // иероглифы всех слов — для нарезки предложения (W_order)
var IDX = null;  // поиск по тексту (клик/выделение)
function buildIdx(){
  if(IDX) return IDX;
  IDX = {h:{}, r:{}, list:[]};
  for(var n in BY_N){
    var w = BY_N[n];
    DICT[w.h] = 1;
    if(!IDX.h[w.h]) IDX.h[w.h] = w;
    var rk = String(w.r||'').toLowerCase();
    if(rk && !IDX.r[rk]) IDX.r[rk] = w;
    IDX.list.push(w);
  }
  return IDX;
}

/* ---------- хранилище ---------- */
function hskState(){
  if(!A.store.hsk) A.store.hsk = {best:{}, attempts:[], weak:{}};
  var s = A.store.hsk;
  if(!s.best) s.best = {};
  if(!s.attempts) s.attempts = [];
  if(!s.weak) s.weak = {};
  return s;
}
function weakCount(){ var w = hskState().weak, k = 0; for(var n in w){ if(w[n]>0) k++; } return k; }

/* ---------- утилиты ---------- */
function wlv(w){
  var n = parseInt(w.l, 10);            // "7-9" -> 7, мусор/нет -> 0 (в экзамен не берём)
  return (n >= 1 && n <= 9) ? n : 0;
}
/* подсветка целевого слова синим внутри примера/задания */
function shortRu(r){ return String(r||'').split(/[/(（;；]/)[0].replace(/\s+/g,' ').trim(); }
function hl(raw, needle){
  raw = String(raw||'');
  if(!raw || !needle) return esc(raw);
  var i = raw.indexOf(String(needle));
  if(i < 0) return esc(raw);
  return esc(raw.slice(0,i)) + '<b class="hsk-hl">' + esc(needle) + '</b>' + esc(raw.slice(i+String(needle).length));
}
function hlRu(raw, r){
  raw = String(raw||'');
  if(!raw) return esc(raw);
  var low = raw.toLowerCase();
  var parts = String(r||'').split(/[;/,（(]/)          // все варианты значения: «тело; здоровье»
    .map(function(s){ return s.replace(/[\s)\]]+$/,'').trim(); })
    .filter(function(s){ return s.length >= 2; });
  if(!parts.length) return esc(raw);
  parts.sort(function(a,b){ return b.length - a.length; });
  for(var p=0; p<parts.length; p++){
    var needle = parts[p].toLowerCase();
    var i = low.indexOf(needle);
    if(i >= 0){
      return esc(raw.slice(0,i)) + '<b class="hsk-hl">' + esc(raw.slice(i, i+needle.length)) + '</b>' + esc(raw.slice(i+needle.length));
    }
  }
  // падежи: префикс длинного варианта + до конца слова
  for(var q=0; q<parts.length; q++){
    var n = parts[q].toLowerCase();
    for(var L = Math.min(n.length, 12); L >= 4; L--){
      var j = low.indexOf(n.slice(0, L));
      if(j >= 0){
        var k = j;
        while(k < raw.length && /[A-Za-zА-Яа-яЁё]/.test(raw.charAt(k))) k++;
        if(k > j) return esc(raw.slice(0,j)) + '<b class="hsk-hl">' + esc(raw.slice(j,k)) + '</b>' + esc(raw.slice(k));
      }
    }
  }
  return esc(raw);
}
function exOf(w){
  var ls = String(w.e||'').split('\n');
  var pin = (ls[1]||'').trim().replace(/^-+\s*/, '').replace(/\s*-+$/, '');
  return {zh:(ls[0]||'').trim(), pin:pin, ru:(ls[2]||'').trim()};
}
function pools(lv){
  if(pools.cache && pools.cache[lv]) return pools.cache[lv];
  pools.cache = pools.cache || {};
  var cum = [], ex = [];
  for(var ti=0; ti<D.topics.length; ti++){
    var ws = D.topics[ti].w;
    for(var i=0; i<ws.length; i++){
      var w = ws[i], l = wlv(w);
      if(l && l <= lv){ cum.push(w); if(l === lv) ex.push(w); }
    }
  }
  return pools.cache[lv] = {cum:cum, ex: ex.length >= 10 ? ex : cum};
}
function pickW(lv, used){
  // игровой зал может задать «фокусные» слова (те, что уже в процессе изучения)
  var focus = pools.focus;
  if(focus && focus.length && Math.random() < 0.7){
    for(var ft = 0; ft < 10; ft++){
      var fw = focus[Math.floor(Math.random() * focus.length)], fl = fw ? wlv(fw) : 0;
      if(fl && fl <= lv && (!used || !used[fw.n])) return fw;
    }
  }
  var p = pools(lv);
  var src = (Math.random() < 0.6 && p.ex.length) ? p.ex : p.cum;
  for(var t=0; t<12; t++){
    var c = src[Math.floor(Math.random()*src.length)];
    if(!used || !used[c.n]) return c;
  }
  return src[Math.floor(Math.random()*src.length)];
}
function makeOpts(correct, lv, key){
  var arr = [{t:correct, ok:true}], seen = {};
  seen[String(correct).toLowerCase()] = 1;
  var p = pools(lv);
  var src = (Math.random() < 0.5 && p.ex.length) ? p.ex : p.cum;
  var guard = 0;
  while(arr.length < 4 && guard++ < 300){
    var c = src[Math.floor(Math.random()*src.length)];
    var t = key(c);
    if(t == null || t === '') continue;
    var k = String(t).toLowerCase();
    if(seen[k]) continue;
    seen[k] = 1;
    arr.push({t:t, ok:false});
  }
  if(arr.length < 4){                      // добор из всего пула уровня
    guard = 0;
    while(arr.length < 4 && guard++ < 300){
      var c2 = p.cum[Math.floor(Math.random()*p.cum.length)];
      var t2 = key(c2);
      if(t2 == null || t2 === '') continue;
      var k2 = String(t2).toLowerCase();
      if(seen[k2]) continue;
      seen[k2] = 1;
      arr.push({t:t2, ok:false});
    }
  }
  return A.shuffle(arr);
}
function chunkize(zh){
  var skip = ' ，。！？、；：“”‘’（）《》…—·\n\t　';
  var out = [], i = 0;
  while(i < zh.length){
    var ch = zh.charAt(i);
    if(skip.indexOf(ch) >= 0){ i++; continue; }
    var hit = false;
    for(var len = Math.min(6, zh.length - i); len >= 1; len--){
      var sub = zh.substr(i, len);
      if(DICT[sub]){ out.push(sub); i += len; hit = true; break; }
    }
    if(!hit){ out.push(ch); i++; }
  }
  return out;
}

/* ---------- генерация вопросов ---------- */
function genSec(sec, count, lv, used){
  var types = [];
  if(sec === 'l'){
    var base = ['lw','lw','lz','ls'];
  } else if(sec === 'r'){
    base = lv >= 3 ? ['rt','rt','rs','ri','rf'] : ['rt','ri','rf','rt'];
  } else {
    base = ['wt','wo','wt','wo'];
  }
  for(var i=0; i<count; i++) types.push(base[i % base.length]);
  types = A.shuffle(types);
  var qs = [];
  for(var j=0; j<count; j++){
    qs.push(makeQ(sec, types[j], lv, used));
  }
  return qs;
}
function makeQ(sec, type, lv, used){
  var w = pickW(lv, used), ex = exOf(w);
  if(used) used[w.n] = 1;
  var q = {sec:sec, type:type, w:w, num:0};
  if(sec === 'l'){
    if(type === 'ls' && (!ex.zh || !ex.ru)){
      type = 'lw';
    }
    if(type === 'lw'){
      q.audio = w.h;
      q.opts = makeOpts(w.r, lv, function(c){ return c.r; });
    } else if(type === 'lz'){
      q.audio = w.h;
      q.opts = makeOpts(w.h, lv, function(c){ return c.h; });
    } else {
      q.type = 'ls';
      q.audio = ex.zh;
      q.opts = makeOpts(ex.ru, lv, function(c){ var e = exOf(c); return e.ru || null; });
    }
  } else if(sec === 'r'){
    if(type === 'rs' && (!ex.zh || !ex.ru)) type = 'rt';
    if(type === 'rf' && (!ex.zh || ex.zh.indexOf(w.h) < 0)) type = 'rt';
    if(type === 'rt'){
      q.shown = w.h;
      q.opts = makeOpts(w.r, lv, function(c){ return c.r; });
    } else if(type === 'rs'){
      q.shown = ex.zh; q.pin = ex.pin;
      q.opts = makeOpts(ex.ru, lv, function(c){ var e = exOf(c); return e.ru || null; });
    } else if(type === 'ri'){
      q.shown = w.r;
      q.opts = makeOpts(w.h, lv, function(c){ return c.h; });
    } else {
      q.type = 'rf';
      q.shown = ex.zh.replace(w.h, '（　　）');
      q.pin = ex.pin;
      q.opts = makeOpts(w.h, lv, function(c){ return c.h; });
    }
  } else {
    if(type === 'wo'){
      var chunks = chunkize(ex.zh);
      if(chunks.length < 2 || chunks.length > 12 || !ex.ru){
        type = 'wt';
      } else {
        q.answer = chunks;
        var pool = A.shuffle(chunks);
        if(pool.join('') === chunks.join('') && pool.length > 1){   // не даём тасованное = эталону
          pool.push(pool.shift());
        }
        q.pool = pool;
      }
    }
    if(type === 'wt'){
      q.type = 'wt';
      q.answer = w.h;
      q.hintRu = w.r; q.hintPin = w.p;
    }
  }
  return q;
}
function genTest(lv){
  var c = CFG[lv], used = {}, secs = [];
  secs.push({key:'l', qs:genSec('l', c.l, lv, used), time:c.lm});
  secs.push({key:'r', qs:genSec('r', c.r, lv, used), time:c.rm});
  if(c.w > 0) secs.push({key:'w', qs:genSec('w', c.w, lv, used), time:c.wm});
  var n = 0;
  for(var i=0; i<secs.length; i++){
    for(var j=0; j<secs[i].qs.length; j++){ secs[i].qs[j].num = ++n; }
  }
  return {secs:secs, total:n};
}

/* ---------- состояние сессии ---------- */
var T = null;
var timerId = null;

function fmtTime(s){
  s = Math.max(0, s);
  return String(Math.floor(s/60)).padStart(2,'0') + ':' + String(s%60).padStart(2,'0');
}
function startTimer(){
  stopTimer();
  timerId = setInterval(function(){
    if(!T || T.mode !== 'test') return;
    T.timeLeft--;
    var el = document.getElementById('hskTimer');
    if(el){
      el.textContent = fmtTime(T.timeLeft);
      el.className = 'hsk-timer' + (T.timeLeft <= 60 ? ' low' : '');
    }
    if(T.timeLeft <= 0){ finish('time'); }
  }, 1000);
}
function stopTimer(){ if(timerId){ clearInterval(timerId); timerId = null; } }

function renderTop(extra){
  var sec = T.secs[T.si];
  var h = '<span class="hsec">' + (T.mode === 'train' ? '💪 Тренировка слабых слов'
    : (sec ? SECS_CN[sec.key] + ' · ' + SECS_RU[sec.key] : 'Результат')) + '</span>';
  if(T.mode === 'test'){
    h += '<span class="hsk-timer' + (T.timeLeft <= 60 ? ' low' : '') + '" id="hskTimer">' + fmtTime(T.timeLeft) + '</span>';
  }
  h += '<button class="icon-btn" data-hsk="quit" title="выйти">✕</button>';
  document.getElementById('hskTop').innerHTML = h;
}
function setBar(done, total){
  var pct = total ? Math.round(done * 100 / total) : 0;
  document.getElementById('hskBar').style.width = pct + '%';
  document.getElementById('hskBarTxt').textContent = pct + '%';
}

/* ---------- меню уровня ---------- */
function renderMenu(){
  var st = hskState();
  var h = '<div class="hsk-info"><b>Формат как на настоящем экзамене HSK 3.0:</b> три раздела — ' +
    '听力 (аудирование) → 阅读 (чтение) → 书写 (письмо), общий таймер, бланк в стиле ответов. ' +
    'Любое слово в тесте можно <b>кликнуть или выделить мышкой</b> — справа откроется карточка: перевод, ' +
    'пиньинь, пример и употребление; при ошибке — полный разбор. ' +
    'Проходной балл — <b>' + PASS_PCT + '%</b> (официальный порог пока не опубликован).</div>';
  h += '<div class="hsk-lvgrid">';
  for(var lv = 1; lv <= 6; lv++){
    var c = CFG[lv];
    var best = st.best[lv];
    var badge = best == null ? '<span class="lvbest">не сдан</span>'
      : (best >= PASS_PCT ? '<span class="lvbest pass">сдан · ' + best + '%</span>'
        : '<span class="lvbest">' + best + '%</span>');
    h += '<button class="hsk-lv" data-hsk="level" data-lv="' + lv + '">' +
      '<div class="lvname">HSK ' + lv + '</div>' +
      '<div class="lvmeta">听力 ' + c.l + ' · 阅读 ' + c.r + (c.w ? ' · 书写 ' + c.w : '') +
      '<br>≈ ' + c.min + ' мин</div>' + badge + '</button>';
  }
  h += '</div>';
  if(weakCount() > 0){
    h += '<button class="btn hsk-weakbtn" data-hsk="train">💪 Тренировать слабые слова (' + weakCount() + ')</button>';
  }
  if(st.attempts.length){
    h += '<div class="hsk-hist"><h4>Последние попытки</h4><table>';
    var rows = st.attempts.slice(-6).reverse();
    for(var i = 0; i < rows.length; i++){
      var a = rows[i];
      h += '<tr><td>' + a.date + '</td><td>HSK ' + a.lv + '</td><td>' + a.c + '/' + a.total +
        '</td><td class="' + (a.ok ? 'pass' : 'fail') + '">' + a.pct + '% · ' + (a.ok ? 'СДАН' : 'НЕ СДАН') + '</td></tr>';
    }
    h += '</table></div>';
  }
  document.getElementById('hskBody').innerHTML = h;
}

/* ---------- запуск теста ---------- */
function startTest(lv){
  var g = genTest(lv);
  T = {mode:'test', lv:lv, secs:g.secs, total:g.total, si:0, qi:0,
       timeLeft:CFG[lv].min * 60, wrong:{}, t0:Date.now(), phase:'intro'};
  A.show('scr-hsktest');
  startTimer();
  renderTop();
  renderIntro();
}
function renderIntro(){
  var sec = T.secs[T.si];
  setBar(0, T.total);
  document.getElementById('hskStage').innerHTML =
    '<div class="hsk-secintro">' +
    '<div class="big">' + SECS_CN[sec.key] + '</div>' +
    '<div class="ru">' + SECS_RU[sec.key] + '</div>' +
    '<div class="cnt">' + sec.qs.length + ' вопросов · ориентир ≈ ' + sec.time + ' мин<br>' +
    'общий таймер экзамена: <b>' + fmtTime(T.timeLeft) + '</b></div>' +
    '<button class="btn" data-hsk="sec-start">▶ Начать раздел</button></div>';
}
function renderQuestion(){
  var sec = T.secs[T.si], q = sec.qs[T.qi];
  setBar(q.num - 1, T.total);
  var h = '<div class="hsk-secband">' + SECS_CN[sec.key] +
    '<span class="sub">' + SECS_RU[sec.key] + ' · ' + q.num + ' / ' + T.total + '</span></div>';
  h += '<div class="hsk-card">';
  h += '<div class="hsk-qnum">ВОПРОС ' + q.num + ' ИЗ ' + T.total + '</div>';

  var A_ = function(i){ return LETTERS[i]; };
  function optsHTML(opts){
    var s = '<div class="hsk-opts">';
    for(var i = 0; i < opts.length; i++){
      s += '<button class="hsk-opt" data-hsk="opt" data-i="' + i + '">' +
        '<span class="ab">' + A_(i) + '</span><span class="ot">' + A.esc(opts[i].t) + '</span></button>';
    }
    return s + '</div>';
  }
  function audioHTML(){
    return '<div class="hsk-audio"><button class="btn" data-hsk="replay" title="прослушать ещё раз">🔊</button></div>';
  }

  if(q.type === 'lw' || q.type === 'lz'){
    h += '<div class="hsk-prompt">' + (q.type === 'lw'
      ? 'Прослушайте слово и выберите перевод'
      : 'Прослушайте слово и выберите иероглифы') + '</div>';
    h += audioHTML();
    h += optsHTML(q.opts);
  } else if(q.type === 'ls'){
    h += '<div class="hsk-prompt">Прослушайте предложение и выберите его значение</div>';
    h += audioHTML();
    h += optsHTML(q.opts);
  } else if(q.type === 'rt' || q.type === 'ri'){
    h += '<div class="hsk-prompt">' + (q.type === 'rt'
      ? 'Выберите перевод слова'
      : 'Выберите иероглифы к этому переводу') + '</div>';
    h += q.type === 'rt'
      ? '<div class="hsk-hanzi" data-hwn="' + q.w.n + '">' + hl(q.shown, q.w.h) + '</div>'
      : '<div class="hsk-prompt" style="text-align:center;font-size:24px;font-weight:900">' + A.esc(q.shown) + '</div>';
    h += optsHTML(q.opts);
  } else if(q.type === 'rs'){
    h += '<div class="hsk-prompt">Прочитайте предложение и выберите его значение</div>';
    h += '<div class="hsk-sent" data-hwn="' + q.w.n + '">' + hl(q.shown, q.w.h) + '</div>';
    if(q.pin) h += '<div class="hsk-pin">' + A.esc(q.pin) + '</div>';
    h += optsHTML(q.opts);
  } else if(q.type === 'rf'){
    h += '<div class="hsk-prompt">Вставьте слово в пропуск</div>';
    h += '<div class="hsk-sent" data-hwn="' + q.w.n + '">' + A.esc(q.shown) + '</div>';
    if(q.pin) h += '<div class="hsk-pin">' + A.esc(q.pin) + '</div>';
    h += optsHTML(q.opts);
  } else if(q.type === 'wt'){
    h += '<div class="hsk-prompt">Напишите иероглифы — ' + A.esc(q.hintRu) + '</div>';
    h += '<div class="hsk-pin">' + A.esc(q.hintPin) + '</div>';
    h += '<input class="hsk-input" id="hskInput" autocomplete="off" spellcheck="false" placeholder="иероглифы">';
    h += '<div class="hsk-nav"><button class="btn know" data-hsk="wt-check">Проверить</button></div>';
  } else if(q.type === 'wo'){
    h += '<div class="hsk-prompt">Составьте предложение по переводу — нажимайте слова по порядку</div>';
    h += '<div class="hsk-pin" style="font-size:17px;font-weight:800;color:#333">' + A.esc(q.w.r) + '</div>';
    h += '<div class="hsk-built" id="hskBuilt"></div>';
    h += '<div class="hsk-chips" id="hskPool"></div>';
    h += '<div class="hsk-nav"><button class="btn know" data-hsk="wo-check">Проверить</button>' +
      '<button class="btn-mini" data-hsk="wo-reset">↺ Сброс</button></div>';
    q.builtPos = q.builtPos || [];
  }

  h += '<div class="hsk-fb" id="hskFb"></div>';
  h += '<div class="hsk-nav" id="hskNav" style="display:none"><button class="btn" data-hsk="next">Далее →</button></div>';
  h += '</div>';

  document.getElementById('hskStage').innerHTML = h;

  if(q.type === 'wt'){
    var inp = document.getElementById('hskInput');
    inp.focus();
    inp.onkeydown = function(e){ if(e.key === 'Enter'){ e.preventDefault(); checkWT(); } };
  }
  if(q.type === 'wo'){ renderChips(); }
  if(q.audio){
    T.autoGen = (T.autoGen || 0) + 1;
    var myGen = T.autoGen;
    setTimeout(function(){
      if(T && T.autoGen === myGen && !q.done && !q.manualSpoke &&
         document.getElementById('scr-hsktest').classList.contains('active')){
        A.speak(q.audio, 'cn', 'auto');
      }
    }, 300);
  }
}

/* ---------- ответы ---------- */
function markDone(q, ok, yourText, rightText, why){
  q.done = true; q.ok = ok;
  q.your = yourText;
  var fb = document.getElementById('hskFb');
  fb.className = 'hsk-fb show ' + (ok ? 'ok' : 'bad');
  fb.innerHTML = ok ? '<b>✓ Верно</b>'
    : '<b>✗ Неверно.</b> Правильный ответ: <b>' + A.esc(rightText) + '</b>';
  var nav = document.getElementById('hskNav');
  if(nav) nav.style.display = 'flex';
  if(!ok){
    T.wrong[q.w.n] = (T.wrong[q.w.n] || 0) + 1;
    openPanel(q.w, {your:yourText, right:rightText, why:why || whyText(q)});
  }
  if(T.mode === 'train') trainGraded(q, ok);
}
function answerMC(i){
  if(!T || T.phase !== 'q') return;
  var q = T.secs[T.si].qs[T.qi];
  if(q.done) return;
  var opts = document.querySelectorAll('.hsk-opt');
  for(var k = 0; k < opts.length; k++){
    opts[k].classList.add('dis');
    if(k === i) opts[k].classList.add(q.opts[i].ok ? 'ok' : 'bad');
    else if(q.opts[k] && q.opts[k].ok) opts[k].classList.add('ok');
  }
  var right = null;
  for(var j = 0; j < q.opts.length; j++){ if(q.opts[j].ok) right = q.opts[j].t; }
  markDone(q, !!q.opts[i].ok, q.opts[i].t, right, whyText(q));
}
function checkWT(){
  if(!T || T.phase !== 'q') return;
  var q = T.secs[T.si].qs[T.qi];
  if(q.done) return;
  var inp = document.getElementById('hskInput');
  var v = String(inp.value || '').trim();
  var ok = v.replace(/\s+/g, '') === String(q.answer).replace(/\s+/g, '');
  inp.disabled = true;
  markDone(q, ok, v || '—', q.answer, whyText(q));
}
function renderChips(){
  var q = T.secs[T.si].qs[T.qi];
  var built = document.getElementById('hskBuilt');
  var pool = document.getElementById('hskPool');
  if(!built || !pool) return;
  var b = '';
  for(var i = 0; i < q.builtPos.length; i++){
    b += '<button class="hsk-chip" data-hsk="chip" data-where="built" data-pos="' + i + '">' +
      A.esc(q.pool[q.builtPos[i]]) + '</button>';
  }
  built.innerHTML = b;
  var p = '';
  for(var j = 0; j < q.pool.length; j++){
    var usedIdx = q.builtPos.indexOf(j);
    p += '<button class="hsk-chip' + (usedIdx >= 0 ? ' used' : '') + '" data-hsk="chip" data-where="pool" data-pos="' + j + '">' +
      A.esc(q.pool[j]) + '</button>';
  }
  pool.innerHTML = p;
}
function chipClick(where, pos){
  var q = T.secs[T.si].qs[T.qi];
  if(q.done) return;
  if(where === 'pool'){
    if(q.builtPos.indexOf(pos) < 0) q.builtPos.push(pos);
  } else {
    q.builtPos.splice(pos, 1);
  }
  renderChips();
}
function checkWO(){
  if(!T || T.phase !== 'q') return;
  var q = T.secs[T.si].qs[T.qi];
  if(q.done) return;
  var built = [];
  for(var i = 0; i < q.builtPos.length; i++){ built.push(q.pool[q.builtPos[i]]); }
  var ok = built.length === q.answer.length;
  if(ok){
    for(var j = 0; j < q.answer.length; j++){ if(built[j] !== q.answer[j]){ ok = false; break; } }
  }
  document.getElementById('hskBuilt').style.borderColor = ok ? '#00a35a' : 'var(--red)';
  markDone(q, ok, built.join('') || '—', q.answer.join(''), whyText(q));
}
function whyText(q){
  var w = q.w, ex = exOf(w);
  if(q.type === 'ls' || q.type === 'rs'){
    return 'Правильный вариант: «' + ex.ru + '». В предложении «' + ex.zh + '» слово «' + w.h + '» — «' + w.r + '».';
  }
  if(q.type === 'rf'){
    return 'В пропуск ставится «' + w.h + '» (' + w.p + ') — «' + w.r + '». ' + (ex.ru ? 'Смысл: ' + ex.ru : '');
  }
  if(q.type === 'wt'){
    return 'Нужно было написать «' + w.h + '» — ' + w.p + ', «' + w.r + '».';
  }
  if(q.type === 'wo'){
    return 'Правильный порядок: ' + q.answer.join('') + '. ' + (ex.ru ? 'Перевод: ' + ex.ru : '');
  }
  return 'Слово «' + w.h + '» (' + w.p + ') — «' + w.r + '».' + (ex.ru ? ' В примере: «' + ex.ru + '».' : '');
}

/* ---------- переходы ---------- */
function nextQ(){
  if(!T) return;
  T.qi++;
  var sec = T.secs[T.si];
  if(T.qi < sec.qs.length){ renderQuestion(); return; }
  T.si++; T.qi = 0;
  if(T.si >= T.secs.length){ finish('done'); return; }
  renderTop();
  renderIntro();
}

/* ---------- завершение ---------- */
function finish(reason){
  if(!T || T.phase === 'done') return;
  stopTimer();
  T.phase = 'done';
  var cSecs = [], correct = 0;
  for(var i = 0; i < T.secs.length; i++){
    var s = T.secs[i], ok = 0;
    for(var j = 0; j < s.qs.length; j++){ if(s.qs[j].done && s.qs[j].ok) ok++; }
    correct += ok;
    cSecs.push({key:s.key, ok:ok, total:s.qs.length});
  }
  var pct = T.total ? Math.round(correct * 100 / T.total) : 0;
  var pass = pct >= PASS_PCT;

  if(T.mode === 'test'){
    var st = hskState();
    var spent = Math.round((Date.now() - T.t0) / 1000);
    st.attempts.push({date:A.today(), lv:T.lv, pct:pct, ok:pass, c:correct, total:T.total});
    if(st.attempts.length > 20) st.attempts.shift();
    if(st.best[T.lv] == null || pct > st.best[T.lv]) st.best[T.lv] = pct;
    for(var n in T.wrong){ st.weak[n] = (st.weak[n] || 0) + T.wrong[n]; }
    A.save();
    T.spent = spent;
  }
  T.result = {correct:correct, pct:pct, pass:pass, secs:cSecs};
  renderTop();
  renderResult();
}
function renderResult(){
  var r = T.result, train = T.mode === 'train';
  var h = '<div class="hsk-score"><div class="hdr' + (r.pass ? '' : ' fail') + '">' +
    (train ? '💪 Тренировка окончена' : 'HSK ' + T.lv + ' · ' + (r.pass ? 'СДАН ✓' : 'НЕ СДАН ✗')) +
    '</div><div class="body">' +
    '<div class="pct ' + (r.pass ? 'pass' : 'fail') + '">' + r.pct + '%</div>' +
    '<div class="verdict">' + r.correct + ' из ' + T.total + ' верно' +
    (train ? '' : ' · проходной ' + PASS_PCT + '% (условный)') + '</div><table>';
  for(var i = 0; i < r.secs.length; i++){
    var s = r.secs[i];
    h += '<tr><td>' + (train ? 'Вопросы тренировки' : SECS_CN[s.key] + ' ' + SECS_RU[s.key]) + '</td><td>' + s.ok + ' / ' + s.total + '</td></tr>';
  }
  if(T.mode === 'test'){
    h += '<tr><td>Затрачено времени</td><td>' + fmtTime(T.spent) + ' из ' + fmtTime(CFG[T.lv].min * 60) + '</td></tr>';
  }
  h += '</table></div></div>';

  var wrongs = [];
  for(var si = 0; si < T.secs.length; si++){
    var qs = T.secs[si].qs;
    for(var qi = 0; qi < qs.length; qi++){
      if(qs[qi].done && !qs[qi].ok) wrongs.push(qs[qi]);
    }
  }
  if(wrongs.length){
    h += '<div class="hsk-wrongs"><h4>⚖ Разбор ошибок (' + wrongs.length + ') — кликните слово</h4>';
    for(var k = 0; k < wrongs.length; k++){
      var q = wrongs[k];
      h += '<div class="hsk-wrow" data-hwn="' + q.w.n + '" data-wq="' + si + '-' + qi + '">' +
        '<span class="num">' + q.num + '</span>' +
        '<span class="zh">' + A.esc(q.w.h) + '</span>' +
        '<span class="yr">вы: ' + A.esc(q.your || '—') + '</span>' +
        '<span class="cr">→ ' + A.esc(rightOf(q)) + '</span></div>';
    }
    h += '</div>';
  }
  h += '<div class="hsk-nav">';
  if(weakCount() > 0){
    h += '<button class="btn know" data-hsk="train">💪 Тренировать слабые (' + weakCount() + ')</button>';
  }
  if(T.mode === 'test'){
    h += '<button class="btn" data-hsk="retry">↻ Заново</button>';
  } else {
    h += '<button class="btn" data-hsk="train">Ещё раз</button>';
  }
  h += '<button class="btn" data-hsk="menu">← К выбору уровня</button></div>';

  document.getElementById('hskStage').innerHTML = h;
  setBar(T.total, T.total);
}
function rightOf(q){
  if(q.opts){ for(var i = 0; i < q.opts.length; i++){ if(q.opts[i].ok) return q.opts[i].t; } }
  return q.answer ? (q.answer.join ? q.answer.join('') : q.answer) : '—';
}

/* ---------- тренировка слабых слов ---------- */
function startTrain(){
  var weak = hskState().weak;
  var ns = [];
  for(var n in weak){ if(weak[n] > 0) ns.push(+n); }
  ns.sort(function(a, b){ return weak[b] - weak[a]; });
  if(!ns.length){
    A.show('scr-hsk');
    renderMenu();
    return;
  }
  ns = ns.slice(0, 8);
  var types = ['rt', 'lw', 'rf', 'wt', 'ri', 'ls'];
  var qs = [];
  var total = Math.min(12, Math.max(6, ns.length * 2));
  for(var i = 0; i < total; i++){
    var w = BY_N[ns[i % ns.length]];
    if(!w) continue;
    var q = rebuildForWord({sec:'r', num:i+1}, types[i % types.length], w);
    if(q) qs.push(q);
  }
  // перенумерация на случай пропусков
  for(var j = 0; j < qs.length; j++){ qs[j].num = j + 1; }
  T = {mode:'train', secs:[{key:'l', qs:qs, time:0}], total:qs.length, si:0, qi:0, wrong:{}, phase:'q'};
  A.show('scr-hsktest');
  renderTop();
  renderQuestion();
}
function rebuildForWord(q, type, w){
  var ex = exOf(w), lv = wlv(w) || 6;
  q.type = type; q.w = w; q.done = false; q.ok = false; q.your = null;
  delete q.opts; delete q.shown; delete q.audio; delete q.answer; delete q.pool; delete q.builtPos;
  if(type === 'lw' || type === 'ls'){
    if(type === 'ls' && (!ex.zh || !ex.ru)) type = 'lw';
    if(type === 'lw'){ q.type = 'lw'; q.audio = w.h; q.opts = makeOpts(w.r, lv, function(c){ return c.r; }); }
    else { q.type = 'ls'; q.audio = ex.zh; q.opts = makeOpts(ex.ru, lv, function(c){ var e = exOf(c); return e.ru || null; }); }
  } else if(type === 'rf'){
    if(!ex.zh || ex.zh.indexOf(w.h) < 0){ q.type = 'rt'; q.shown = w.h; q.opts = makeOpts(w.r, lv, function(c){ return c.r; }); }
    else { q.type = 'rf'; q.shown = ex.zh.replace(w.h, '（　　）'); q.pin = ex.pin; q.opts = makeOpts(w.h, lv, function(c){ return c.h; }); }
  } else if(type === 'wt'){
    q.type = 'wt'; q.answer = w.h; q.hintRu = w.r; q.hintPin = w.p;
  } else if(type === 'ri'){
    q.type = 'ri'; q.shown = w.r; q.opts = makeOpts(w.h, lv, function(c){ return c.h; });
  } else {
    q.type = 'rt'; q.shown = w.h; q.opts = makeOpts(w.r, lv, function(c){ return c.r; });
  }
  return q;
}
function trainGraded(q, ok){
  if(T.mode !== 'train') return;
  var st = hskState(), n = q.w.n;
  if(ok){
    st.weak[n] = (st.weak[n] || 1) - 1;
    if(st.weak[n] <= 0) delete st.weak[n];
  } else {
    st.weak[n] = (st.weak[n] || 0) + 1;
  }
  A.save();
}

/* ---------- боковая панель ---------- */
var panel = null, panelBody = null, panelW = null;
function openPanel(w, an){
  if(!w) return;
  if(!panel){ panel = document.getElementById('hskPanel'); panelBody = document.getElementById('hskPanelBody'); }
  panelW = w;
  var ex = exOf(w), h = '';
  if(an){
    h += '<div class="pw-an"><b>⚖ РАЗБОР ОШИБКИ</b><br>' +
      'Ваш ответ: <span class="your">' + A.esc(an.your || '—') + '</span><br>' +
      'Правильный ответ: <span class="right">' + A.esc(an.right || '—') + '</span>' +
      (an.why ? '<br>' + A.esc(an.why) : '') + '</div>';
  }
  h += '<div class="pw-h" data-hsk="pspeak" title="произнести">' + A.esc(w.h) + '</div>';
  h += '<div class="pw-pin">' + A.esc(w.p || '') + '</div>';
  h += '<div class="pw-ru">' + A.esc(w.r || '') + '</div>';
  h += '<div class="pw-tags"><span class="pw-tag">HSK ' + A.esc(w.l || '?') + '</span>';
  if(w.ja) h += '<span class="pw-tag"><img class="pw-flag" src="flags/jp.png" alt="JP">' + A.esc(w.ja) + '</span>';
  if(w.ko) h += '<span class="pw-tag"><img class="pw-flag" src="flags/kr.png" alt="KR">' + A.esc(w.ko) + '</span>';
  if(hskState().weak[w.n]) h += '<span class="pw-tag">💪 слабое ×' + hskState().weak[w.n] + '</span>';
  h += '</div>';
  h += '<div class="pw-speak"><button class="btn-mini" data-hsk="pspeak">🔊 Произнести</button></div>';
  if(ex.zh){
    h += '<div class="pw-sec"><h5>Пример и употребление</h5><div class="pw-ex">' +
      '<div class="zh" data-hsk="pex" title="прослушать">' + hl(ex.zh, w.h) + '</div>' +
      (ex.pin ? '<div class="pin">' + hl(ex.pin, w.p) + '</div>' : '') +
      (ex.ru ? '<div class="ru">' + hlRu(ex.ru, w.r) + '</div>' : '') + '</div></div>';
  }
  var ww = window.INWORDS_WW && window.INWORDS_WW[w.n];
  if(ww && ww.sents && ww.sents.length){
    h += '<div class="pw-sec"><h5>Ещё примеры</h5>';
    for(var i = 0; i < Math.min(3, ww.sents.length); i++){
      var s = ww.sents[i];
      h += '<div class="pw-ex" style="margin-bottom:6px"><div class="zh">' + hl(s.zh, w.h) + '</div>' +
        (s.pin ? '<div class="pin">' + hl(s.pin, w.p) + '</div>' : '') +
        (s.ru ? '<div class="ru">' + hlRu(s.ru, w.r) + '</div>' : '') + '</div>';
    }
    h += '</div>';
  }
  if(ww && ww.adj && ww.adj.length){
    h += '<div class="pw-sec"><h5>Сочетания</h5><div class="pw-ex">';
    for(var j = 0; j < Math.min(4, ww.adj.length); j++){
      var a = ww.adj[j];
      h += '<div>' + A.esc(a.h) + ' <span class="pin">' + A.esc(a.p) + '</span> — ' + A.esc(a.r) + '</div>';
    }
    h += '</div></div>';
  }
  panelBody.innerHTML = h;
  panel.classList.add('open');
}
function closePanel(){
  if(!panel){ panel = document.getElementById('hskPanel'); }
  panel.classList.remove('open');
}
function findByText(sel){
  var idx = buildIdx();
  if(idx.h[sel]) return idx.h[sel];
  var rk = sel.toLowerCase();
  if(idx.r[rk]) return idx.r[rk];
  var hasCJK = /[一-鿿]/.test(sel);
  var i, w;
  if(hasCJK && sel.length <= 6){
    var best = null;
    for(i = 0; i < idx.list.length; i++){
      w = idx.list[i];
      if(w.h.length <= 6 && w.h.indexOf(sel) >= 0 && w.h !== sel){
        if(!best || w.h.length < best.h.length) best = w;
      }
    }
    if(best) return best;
  }
  if(!hasCJK && sel.length >= 4){
    for(i = 0; i < idx.list.length; i++){
      w = idx.list[i];
      if(String(w.r || '').toLowerCase().indexOf(rk) >= 0) return w;
    }
  }
  return null;
}

/* ---------- события ---------- */
document.addEventListener('click', function(e){
  if(!e.target || !e.target.closest) return;

  // карточка слова по клику
  var hw = e.target.closest('[data-hwn]');
  if(hw && !e.target.closest('#hskPanel') && !e.target.closest('.hsk-opt')){
    var w = BY_N[+hw.getAttribute('data-hwn')];
    if(w){
      var wr = hw.getAttribute('data-wq');
      if(wr && T && T.secs){
        var pr = wr.split('-');
        var qq = T.secs[+pr[0]] && T.secs[+pr[0]].qs[+pr[1]];
        openPanel(w, qq ? {your:qq.your, right:rightOf(qq), why:whyText(qq)} : null);
      } else {
        openPanel(w, null);
      }
      return;
    }
  }

  var b = e.target.closest('[data-hsk]');
  if(!b) return;
  var act = b.getAttribute('data-hsk');
  switch(act){
    case 'level': startTest(+b.getAttribute('data-lv')); break;
    case 'sec-start':
      T.phase = 'q';
      renderTop();
      renderQuestion();
      break;
    case 'opt': answerMC(+b.getAttribute('data-i')); break;
    case 'replay':
      var q0 = T && T.secs[T.si] && T.secs[T.si].qs[T.qi];
      if(q0 && q0.audio){ q0.manualSpoke = true; A.speak(q0.audio, 'cn'); }
      break;
    case 'wt-check': checkWT(); break;
    case 'wo-check': checkWO(); break;
    case 'wo-reset':
      var q1 = T.secs[T.si].qs[T.qi];
      if(q1.done) break;
      q1.builtPos = [];
      renderChips();
      break;
    case 'chip': chipClick(b.getAttribute('data-where'), +b.getAttribute('data-pos')); break;
    case 'next': nextQ(); break;
    case 'retry': startTest(T.lv); break;
    case 'menu': stopTimer(); T = null; A.show('scr-hsk'); renderMenu(); break;
    case 'quit':
      if(T && T.mode === 'test' && T.phase !== 'done'){
        if(!window.confirm('Выйти из теста? Прогресс попытки не сохранится.')) break;
      }
      stopTimer(); T = null; A.show('scr-hsk'); renderMenu();
      break;
    case 'train': startTrain(); break;
    case 'pspeak': if(panelW) A.speak(panelW.h, 'cn'); break;
    case 'pex': if(panelW){ var e1 = exOf(panelW); if(e1.zh) A.speak(e1.zh, 'cn'); } break;
  }
});

// меню уровня: перерисовать при переходе
document.addEventListener('click', function(e){
  if(!e.target || !e.target.closest) return;
  var b = e.target.closest('[data-go]');
  if(b && b.getAttribute('data-go') === 'scr-hsk') renderMenu();
});

// закрытие панели
document.addEventListener('click', function(e){
  if(!e.target || !e.target.closest) return;
  if(e.target.closest('#hskPanelClose')){ closePanel(); return; }
  var inPanel = e.target.closest('#hskPanel');
  var onWord = e.target.closest('[data-hwn],[data-hsk]');
  if(panel && panel.classList.contains('open') && !inPanel && !onWord){ closePanel(); }
});
document.addEventListener('keydown', function(e){
  if(e.key === 'Escape'){ closePanel(); return; }
  if(!T || T.phase !== 'q') return;
  if(e.key === 'Enter'){
    var ae = document.activeElement;
    if(ae && ae.tagName === 'INPUT') return;      // ввод обрабатывает сам
    var nav = document.getElementById('hskNav');
    if(nav && nav.style.display !== 'none'){ nextQ(); }
  }
});

// выделение мышкой слова → карточка
document.addEventListener('mouseup', function(){
  var sc = document.getElementById('scr-hsktest');
  var sc2 = document.getElementById('scr-hsk');
  var inTest = sc && sc.classList.contains('active');
  var inMenu = sc2 && sc2.classList.contains('active');
  if(!inTest && !inMenu) return;
  setTimeout(function(){
    var sel = '';
    try{ sel = String(window.getSelection() || ''); }catch(err){ return; }
    sel = sel.trim();
    if(!sel || sel.length > 60 || /[\r\n]/.test(sel)) return;
    var ae = document.activeElement;
    if(ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA')) return;
    var w = findByText(sel);
    if(w) openPanel(w, null);
  }, 15);
});

// отладочный доступ (проверка пулов уровней) + генератор для пазлов HSK
A.pools = pools;
A.wlv = wlv;
A.makeQ = makeQ;
A.exOf = exOf;

})();
