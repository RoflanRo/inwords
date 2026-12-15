# Деплой InWords → 104.156.149.194

## Доступ
```powershell
ssh -i "$env:USERPROFILE\.ssh\id_ed25519" -o IdentitiesOnly=yes inwords@104.156.149.194 "..."
```
- Ключ: `C:\Users\NIGGOR\.ssh\id_ed25519` (IdentitiesOnly=yes)
- Отпечаток сервера (сверен): `SHA256:BfrwraDP7vi4RNj9n5UgM2xjwrTN31YoeQc80mRR/9g`
- Архитектура сервера: `x86_64`, podman 5.7.1, rootless, linger включён
- Исходники: `/home/inwords/backend/` (Containerfile, server.py, www/); артефакты: `/home/inwords/artifacts/`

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
Новый тег на каждый релиз (сейчас `v5`, см. `build-image.ps1`: `$outTar` и `RepoTags`).

## Переключение юнита (ОБЯЗАТЕЛЬНО!)
`/home/inwords/.config/containers/systemd/inwords-backend.container`:
- **текущее `Image=`**: `localhost/inwords-backend:v5` (релиз 15.12.2026)
- **прежнее значение `Image=`**: `localhost/inwords-backend:v4` (для отката; дальше `v3`, `v2`, `v1` и `localhost/inwords-demo:v1`)
- `PublishPort=127.0.0.1:18828:8080` — сохранить
```bash
sed -i 's|Image=localhost/inwords-backend:v1|Image=localhost/inwords-backend:v2|' \
  ~/.config/containers/systemd/inwords-backend.container
systemctl --user daemon-reload
systemctl --user restart inwords-backend.service
systemctl --user status inwords-backend.service --no-pager
```

## Проверки (обязательны все)
```bash
podman ps --format '{{.Image}} {{.Status}}'        # должен быть inwords-backend:v5, Up
curl -fsS http://127.0.0.1:18828/api/health         # {"status":"ok"}
curl -fsS https://inwords.pawgram.art/api/health    # {"status":"ok"}
curl -fsS https://inwords.pawgram.art/ | grep -oE '<title>[^<]*|logo\.png'
```
Важно: `/api/health` отвечает 200 и у демо — главная страница **обязана** содержать
`<title>InWords` и `logo.png`, иначе это не наш образ.

## Откат
Вернуть предыдущий тег (`localhost/inwords-backend:v2`, ещё раньше `v1` и `localhost/inwords-demo:v1`),
затем `daemon-reload` + `restart`.
При ошибке: `journalctl --user -u inwords-backend.service -n 50 --no-pager`.

## Стек приложения
- `server.py`: статика `www/` + `/api/health`, слушает `0.0.0.0:8080`, пользователь `65534:65534`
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
