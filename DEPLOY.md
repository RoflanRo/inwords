# Деплой InWords → два сервера

## Доступ
```powershell
ssh -i "$env:USERPROFILE\.ssh\id_ed25519" -o IdentitiesOnly=yes inwords@104.156.149.194 "..."   # origin
ssh -i "$env:USERPROFILE\.ssh\id_ed25519" -o IdentitiesOnly=yes -o StrictHostKeyChecking=accept-new inwords@95.182.122.127 "..."   # фронт
```
- Ключ: `C:\Users\NIGGOR\.ssh\id_ed25519` (IdentitiesOnly=yes)
- Отпечаток origin (сверен): `SHA256:BfrwraDP7vi4RNj9n5UgM2xjwrTN31YoeQc80mRR/9g`
- Архитектура: `x86_64`, podman rootless, linger включён
- **origin 104.156.149.194** — юнит quadlet: `~/.config/containers/systemd/inwords-backend.container`
- **фронт 95.182.122.127** — реальный путь домена inwords.pawgram.art (nginx → свой локальный 127.0.0.1:18828);
  юнит: `~/.config/systemd/user/inwords-backend.service` с `ExecStart=podman run ... localhost/inwords-backend:vN` (НЕ .container)

## Сборка и передача образа
Локального podman-движка нет (только Podman Desktop GUI, без WSL2) — образ собирается как docker-archive
и импортируется через `podman load`:
1. Сборка архива: `C:\Users\NIGGOR\AppData\Local\Temp\opencode\inwords-deploy\build-image.ps1`
   (база `python:3.13-alpine` + слой `app/server.py` + `app/www/`; **diff_ids — с префиксом `sha256:`,
   имена слоёв в manifest — `<hex>.tar`**, иначе `podman load` падает).
2. Передача: `scp ... inwords-backend-v1.tar inwords@104.156.149.194:/home/inwords/artifacts/`
3. На сервере: `podman load -i ~/artifacts/inwords-backend-v1.tar`

Когда появится штатный podman локально:
```powershell
podman build -t localhost/inwords-backend:v1 .
podman save -o inwords-backend-v1.tar localhost/inwords-backend:v1
scp inwords-backend-v1.tar inwords@104.156.149.194:artifacts/
# на сервере:
podman load -i ~/artifacts/inwords-backend-v1.tar
```
Новый тег на каждый релиз (сейчас `v10`, см. `build-image.ps1`: `$outTar` и `RepoTags`).
Перед сборкой — скопировать свежие файлы: `inwords-deploy\stage.ps1` копирует
`index.html, data.js, wordwork.js, logo.png, hsk.js, games.js, flags/*` и `server.py`
из рабочей копии в `<deploy>\www\` и патчит `build-image.ps1` (`v9`→`v10`).

## Переключение юнита (ОБЯЗАТЕЛЬНО!)
**origin** — `/home/inwords/.config/containers/systemd/inwords-backend.container`:
- **текущее `Image=`**: `localhost/inwords-backend:v10` (релиз 26.12.2026)
- **прежнее значение `Image=`**: `localhost/inwords-backend:v9` (для отката; дальше `v8`…`v1`)
- `PublishPort=127.0.0.1:18828:8080` — сохранить
```bash
sed -i 's|Image=localhost/inwords-backend:v9|Image=localhost/inwords-backend:v10|' \
  ~/.config/containers/systemd/inwords-backend.container
systemctl --user daemon-reload
systemctl --user restart inwords-backend.service
systemctl --user status inwords-backend.service --no-pager
```
**фронт** — `~/.config/systemd/user/inwords-backend.service` (ExecStart c podman run, тег в команде):
```bash
sed -i 's|localhost/inwords-backend:v9|localhost/inwords-backend:v10|' ~/.config/systemd/user/inwords-backend.service
systemctl --user daemon-reload && systemctl --user restart inwords-backend.service
```

## Проверки (обязательны все, на обоих серверах)
```bash
podman ps --format '{{.Image}} {{.Status}}'        # должен быть inwords-backend:v10, Up
curl -fsS http://127.0.0.1:18828/api/health         # {"status":"ok"}
curl -fsS https://inwords.pawgram.art/api/health    # {"status":"ok"} (фронт)
curl -fsS https://inwords.pawgram.art/ | grep -oE '<title>[^<]*|hskbtn'
curl -fsS https://inwords.pawgram.art/api/tts?text=%E5%85%B3%E4%B8%8A\&lang=zh-CN | head -c 4   # mp3-заголовок
```
Важно: `/api/health` отвечает 200 и у демо — главная страница **обязана** содержать
`<title>InWords`, `hskbtn` и `logo.png`, иначе это не наш образ.
Признак кода с фиксами: в index.html есть `.hsk-hl`, `ttsSplit`, `.th-hole`, `.pz-snd`, `.mt-pin`
и `.mah-py`, в hsk.js — `function wlv`, в games.js — `MT_COLORS`, `function thPickTopics`,
`HANG_DEMO`, `pinMapFor` и `cnPinyin`.
Проверка TTS: `curl -fsS 'http://127.0.0.1:18828/api/tts?text=%E5%85%B3%E4%B8%8A&lang=zh-CN' | head -c 4 | od -c`
→ байты вида `377 363 204 304` (mp3 frame, а не HTML).

## Откат
Вернуть предыдущий тег (`localhost/inwords-backend:v9`, ещё раньше `v8` и `localhost/inwords-demo:v1`),
затем `daemon-reload` + `restart`.
При ошибке: `journalctl --user -u inwords-backend.service -n 50 --no-pager`.

## Стек приложения
- `server.py`: статика `www/` + `/api/health` + `/api/tts?text=..&lang=..` (прокси Google TTS → mp3), слушает `0.0.0.0:8080`, пользователь `65534:65534`
- Локальная разработка: `serve.ps1` (localhost:8765, та же логика `/api/tts`)
- Nginx проксирует домен на `127.0.0.1:18828` с сохранением пути
- Прогресс в браузере: localStorage `inwords-v1`

## Статус
- 06.12.2026: первый деплой `inwords-backend:v1`.
- 07.12.2026: релиз `inwords-backend:v2` — фиксы озвучки, повтора темы и
  подбора примеров/сочетаний; https://inwords.pawgram.art/ отдаёт index.html 103260 байт
  (признак нового кода — `fullQueue` и кнопка «Пройти тему заново» в разметке).
- 07.12.2026: релиз `inwords-backend:v3` — TTS с ретраем без явного голоса
  (первое нажатие молчало, второе обрывалось), расширенные пулы предложений
  в «Работе со словом» (живой пример из данных первым, дальше — разные шаблоны
  по номеру слова), размер index.html 104684 байт.
- 13.12.2026: релиз `inwords-backend:v4` — 6040 слов (HSK 3.0 L1–L6 + свои),
  в data.js 1868767 байт (признак — слова с n>5032, например «太阳» n=255
  и новые L6), index.html 104800 байт.
- 15.12.2026: релиз `inwords-backend:v5` — перегруппировка тем 65 → 229
  (каждая группа 20–35 слов; разбиты 50 крупных групп по смыслу, мелкие
  оставлены как есть), в data.js 1884418 байт (признак — 229 тем,
  например «水果 - Shuǐguǒ - Фрукты» отдельно от овощей), index.html 104800 байт.
- 23.12.2026: релиз `inwords-backend:v6` — пробный тест HSK 3.0 (L1–L6 в формате
  экзамена, панель разбора по клику/выделению мышкой, тренировка слабых слов),
  hsk.js в образе (признак — кнопка `hskbtn` «🎯 Пробный тест HSK», index.html 115609 байт).
- 24.12.2026: `v6` пересобран с фиксами: (1) слова «7-9» уровня больше не попадают
  в L1 (`wlv()`), (2) в примере панели синим подсвечивается только целевое слово
  (`.hsk-hl`), весь перевод больше не огромный синий, (3) озвучка языков без
  системного голоса через `/api/tts` (Google TTS прокси, same-origin без ORB)
  с откатом на локальный голос; index.html 118026 байт, hsk.js 36403 байт;
  задеплоено на оба сервера, проверки пройдены.
- 24.12.2026: `v6` пересобран снова — «🎮 Игровой зал» (games.js): пазлы-алфавиты
  (хирагана46, катакана, хангыль18 с названиями букв), сетка 4×6, верный ответ
  открывает кусочек, финал = SVG-картинка-награда + фанфар, подсказки-мнемоники,
  прогресс в localStorage `inwords-games-v1`; index.html 123036 байт,
  games.js 20493 байт; задеплоено на оба сервера (health ok, «Игровой зал» в index).
- 24.12.2026: `v6` пересобран — хангыль расширен до 40 букв (14 согласных
  включая ㅋ, 5 двойных, 10 базовых гласных, 11 составных/дифтонгов), названия
  с латиницей («чхий (ch)»), карточка алфавита показывает структуру
  «14+10+5+11 = 40 букв»; games.js 23450 байт; задеплоено на оба сервера
  (health ok, grep: «Игровой зал»=3, «чхий (ch)»=1, «40 букв»=2).
- 25.12.2026: релиз `inwords-backend:v7` (коммит `7b1af37`, задеплоено на оба сервера) —
  флаги вместо JP/KR, крупные теги и варианты ответа с ромадзи, понятные задания
  пазлов HSK, итог сессии с % и разбором ошибок, подсветка тем (зелёная — все слова
  пройдены, жёлтая — в работе), блок статистики мини-игр. index.html 132330 байт,
  games.js 30435 байт, hsk.js 37459 байт; проверки: health ok, TTS mp3 (FF F3 84 C4),
  `end-pct`=3, `pw-flag`=1, `INWORDS_GAMES`=1. `Прыжки/Змейка/Сопоставление`
  в v7 ещё «скоро» — их код в рабочей копии, будет в следующем теге.
  Накат: `sed -i s/v6/v7/g` по файлу юнита (в ssh-команде без одинарных кавычек вокруг
  выражения sed), затем `systemctl --user daemon-reload && restart`.
- 25.12.2026: релиз `inwords-backend:v8` (коммит `82c7e0a`, задеплоено на оба сервера) —
  игровой зал целиком: «Прыжки» (HP-полоса HSK, ответы и буквы, touch-кнопки ◀ ▲ ▶),
  «Змейка» (сбор букв слова по порядку, D-pad, безопасный старт, проверка достижимости
  букв, скорость 320→230 мс), «Сопоставление» (3 режима: иероглиф/пиньинь/перевод),
  «Одень героя» (3 сцены: одежда 穿/戴, кошка, моё утро; 22 слова в пуле, выбор кликом и
  drag&drop, озвучка на CN/JP/KR), «Маджонг-слова» (12 слов из 24 плиток, 2 слоя,
  подсказка, перемешивание, комбо, награда-пазл); статистика по всем мини-играм
  (алфавиты, HSK 1–6, новые игры: партии, точность, рекорды, общий топ слабых слов).
  index.html 143726 байт, games.js 97718 байт, hsk.js 37459 байт; образ
  `inwords-backend-v8.tar` 50286592 байт, sha256 `43941956…4dd70a`. Проверки: health ok
  на обоих серверах и на домене, образ `inwords-backend:v8` Up, index 143726, games.js 97718,
  TTS mp3 (`FF F3 84 C4`), в браузере на проде открываются все 7 карточек зала,
  «Одень героя» (8 слотов, 22 слова) и «Маджонг-слова» (24 плитки).
  Накат: `sed -i s/v7/v8/g` по файлу юнита, затем `systemctl --user daemon-reload && restart`.
- 25.12.2026: релиз `inwords-backend:v9` (задеплоено на оба сервера) — глобальный фикс
  обрывающейся озвучки: серверный `/api/tts` режет длинный текст на фразы ≤180 символов
  (клиент — ≤140), 2 зеркала Google × 2 попытки, склейка mp3, кэш до 400 записей/48 МБ;
  клиент качает mp3 через fetch → blob, держит один `Audio`, заранее подгружает следующий
  кусок, разблокирует звук первым жестом, автоподсказки идут в очередь (`'auto'`) и не
  обрывают текущую реплику, фолбэк на `speechSynthesis` по кускам. «Змейка» — пошаговая:
  один шаг на свежее нажатие W/A/S/D, стрелок или D-pad, без авто-движения, разворот в шею
  и автоповтор клавиши игнорируются, после ошибки пауза 900 мс. «Сопоставление» — правые
  варианты не переставляются при выборе слева, каждая найденная пара красится одним цветом
  на обеих карточках (6 разных цветов). «Одень героя» — перекомпонованная сцена (герой
  сверху, слоты 2×N, 4 в ряд на ≥620px), крупные иероглифы 25–30px, ромадзи/перевод 13–15px,
  на узких экранах пул в 2 колонки. Новая мини-игра «Лунки тем» (CN): 6 случайных тем × 3
  слова = 18 слов, 6 цветных лунок-тем, клик слово→лунка или лунка→слово, drag&drop,
  у каждого слова ровно одна верная тема, очки 10+(серия−1)·2, ошибка −5 с подсказкой темы,
  озвучка, слабые слова, рекорд, награда, строка в статистике и финал с «Ещё партия».
  Мелочи: favicon, логотип и кнопки языков помещаются на 300–380px без горизонтального скролла.
  index.html 153347 байт, games.js 111759 байт, hsk.js 37467 байт, server.py 6104 байт;
  образ `inwords-backend-v9.tar` 50313728 байт, sha256 `ad0ab798…2e7c2e`, слой
  `951af4df…74df`. Перед переключением v9 проверен отдельным контейнером на порту 18829
  (health ok, короткий TTS `FF F3 84 C4`, длинный TTS 207 симв. → 431808 байт mp3, 200).
  Проверки после наката: health ok и образ `inwords-backend:v9` Up на обоих серверах и на
  домене, index 153347, games.js 111759, TTS mp3 (`FF F3 84 C4`), в браузере на проде
  8 карточек зала, «Лунки тем» (6 лунок, 18 слов), озвучка с прода доигрывает до `ended`.
  Накат: `sed -i s/v8/v9/g` по файлу юнита, затем `systemctl --user daemon-reload && restart`.
- 26.12.2026: релиз `inwords-backend:v10` (задеплоено на оба сервера) — пиньинь под
  иероглифами в «Сопоставлении» (режимы h2r/r2h, `.mt-han` + `.mt-pin`, цвет пары
  наследуется; в p2r пиньинь уже слева), «Маджонге-слова» (на плитках `.mah-hz`/`.mah-py`
  и в подсказке «经 (jīng)»: слоги из `w.p` через `pinMapFor`/`pinSplit`, неоднозначные
  чтения пропускаются, `PY_FIX` для 西南/原来) и «Прыжках» (крупные шрифты: prompt 25px,
  блоки 25px, ханьцзы 38px + пиньинь 22px, big 26/38/54px; автоподбор кегля блока и
  пиньиня по ширине, перенос по словам `jzLines` с безопасным разрывом длинных слов).
  Кнопка озвучки 🔊 (`.pz-snd`) в пазлах-алфавитах (хирагана, катакана, хангыль):
  `ALPHABETS[k].say`, `HANG_DEMO` (отдельные чамо → слог с «а»), звук через `/api/tts`
  для обоих типов вопросов (`sayLang`). index.html 154560 байт, games.js 122141 байт,
  hsk.js 37467 байт, server.py 6104 байт; образ `inwords-backend-v10.tar` 50324992 байт,
  sha256 `d6ad6018…4de7f9e`, слой `c6824f0b…958ed4`. Перед переключением v10 проверен
  тест-контейнером на порту 18829 (health ok, index 154560, games.js 122141, маркеры
  `pz-snd/mt-pin/mah-py` и `HANG_DEMO/pinMapFor/cnPinyin/jzLines`, TTS `fff384c4` для
  zh-CN, ja-JP и ko-KR). После наката оба сервера и домен отдают v10; в браузере на
  проде открываются «Сопоставление», «Маджонг» (24 плитки с пиньинем), «Прыжки»,
  алфавит (кнопка озвучки). Локально проверены: пиньинь в «Сопоставлении» (6 подписей
  в h2r/r2h, порядок правых вариантов не меняется), «Маджонг» (пиньинь на плитках и в
  подсказке, без overflow на 320/380px), «Прыжки» (крупные шрифты, пиньинь, текст в
  пределах блоков, hit-тест: верный +10 м и рост, неверный −жизнь), алфавиты
  (хира や→ja-JP, ката ネ→ja-JP, хангыль 이 (ㅣ)→ko-KR).
  Накат: `sed -i s/v9/v10/g` по файлу юнита, затем `systemctl --user daemon-reload && restart`.
