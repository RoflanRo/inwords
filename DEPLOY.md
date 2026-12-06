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
Новый тег на каждый релиз (сейчас `v1`).

## Переключение юнита (ОБЯЗАТЕЛЬНО!)
`/home/inwords/.config/containers/systemd/inwords-backend.container`:
- **прежнее значение `Image=`**: `localhost/inwords-demo:v1` (для отката)
- **текущее `Image=`**: `localhost/inwords-backend:v1`
- `PublishPort=127.0.0.1:18828:8080` — сохранить
```bash
sed -i 's|Image=localhost/inwords-demo:v1|Image=localhost/inwords-backend:v1|' \
  ~/.config/containers/systemd/inwords-backend.container
systemctl --user daemon-reload
systemctl --user restart inwords-backend.service
systemctl --user status inwords-backend.service --no-pager
```

## Проверки (обязательны все)
```bash
podman ps --format '{{.Image}} {{.Status}}'        # должен быть inwords-backend:v1, Up
curl -fsS http://127.0.0.1:18828/api/health         # {"status":"ok"}
curl -fsS https://inwords.pawgram.art/api/health    # {"status":"ok"}
curl -fsS https://inwords.pawgram.art/ | grep -oE '<title>[^<]*|logo\.png'
```
Важно: `/api/health` отвечает 200 и у демо — главная страница **обязана** содержать
`<title>InWords` и `logo.png`, иначе это не наш образ.

## Откат
Вернуть `Image=localhost/inwords-demo:v1`, затем `daemon-reload` + `restart`.
При ошибке: `journalctl --user -u inwords-backend.service -n 50 --no-pager`.

## Стек приложения
- `server.py`: статика `www/` + `/api/health`, слушает `0.0.0.0:8080`, пользователь `65534:65534`
- Nginx проксирует домен на `127.0.0.1:18828` с сохранением пути
- Прогресс в браузере: localStorage `inwords-v1`

## Статус на 2026-12-06
Деплой выполнен: `localhost/inwords-backend:v1` (ID 77a6283d22cf) работает,
https://inwords.pawgram.art/ отдаёт InWords (title + logo.png ✓).
