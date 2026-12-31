# Приватность и локальная установка КиноПульта

[README](../README.md) · [Seedpipe](seedpipe-setup.ru.md) · [English](#english)

## Что именно происходит

КиноПульт не содержит собственного сервера аналитики, не отправляет токен Seedpipe или историю просмотра разработчику. Но **до начала работы плагина** приложение Lampa делает HTTP-запрос за JS.

В [исходнике загрузчика Lampa](https://github.com/yumata/lampa-source/blob/b0d346324d3a87f4669136a2df98d64608f52be5/src/core/plugins.js#L141-L162) на проверенном коммите функция addPluginParams добавляет к ссылкам без IPv4-адреса следующие параметры:

- email (адрес учётной записи CUB в Base64, если выполнен вход);
- logged (признак входа);
- origin (хост страницы Lampa в Base64);
- reset (случайное значение против кэширования).

Base64 — не шифрование. Хостинг JS может получить эти данные вместе с обычными сетевыми метаданными запроса. Это поведение Lampa, а не код КиноПульта. Не отправляйте полный URL с параметрами в Issues или скриншотах. В других сборках Lampa поведение может отличаться.

При загрузке JS по **буквальному частному IPv4** проверенный код пропускает добавление этих параметров. Поэтому более приватный вариант — хранить закреплённый файл на своём компьютере, NAS или домашнем сервере. Никаких новых облачных сервисов не требуется.

## Вариант A: GitHub Pages (простая установка)

Если приемлема описанная особенность Lampa, используйте постоянную HTTPS-ссылку обновлений:
https://andrei-s96s.github.io/kinopult/kinopult.js

Чтобы версия оставалась неизменной, используйте [закреплённую beta 5](https://andrei-s96s.github.io/kinopult/v0.1.0-beta.5/kinopult.js).

Это только загрузка JS, а не хранение/проксирование видео. Позиции просмотра сохраняются локально и синхронизируются с выбранным вами Seedpipe; токен используется только для его API, не для хостинга КиноПульта. КиноПульт не синхронизирует собственную локальную историю через CUB.

## Вариант B: локальная установка (рекомендуется при повышенных требованиях к приватности)

### 1. Подготовить файлы (Mac, Linux и NAS с Python 3)

Закреплённый архив beta 5 содержит JS, LICENSE, NOTICE и сторонние уведомления. Команды ниже создадут новую отдельную папку, проверят SHA-256 архива и скрипта и распакуют только эти четыре файла. Если ошибка контрольной суммы — не продолжайте.

```bash
(
  set -e
  folder="$(mktemp -d "$HOME/kinopult-beta5.XXXXXX")"
  cd "$folder"
  curl -fL -o kinopult.zip \
    'https://andrei-s96s.github.io/kinopult/v0.1.0-beta.5/kinopult-0.1.0-beta.5.zip'
  python3 - <<'PY'
from pathlib import Path
import hashlib, zipfile
def check(data, expected):
    if hashlib.sha256(data).hexdigest() != expected:
        raise SystemExit("SHA-256 mismatch")
check(Path("kinopult.zip").read_bytes(), "941ec7e7ec21a6ab0f484bd758ffc7870e356a62d2187486eea7b31bd22992c2")
with zipfile.ZipFile("kinopult.zip") as archive:
    check(archive.read("kinopult.js"), "af2149be268cbff16c34d30cd1d456e562698b9de25802cedded88a116c03abf")
    public = Path("public")
    public.mkdir()
    for name in ("kinopult.js", "LICENSE", "NOTICE", "THIRD-PARTY-LICENSES.txt"):
        (public / name).write_bytes(archive.read(name))
print("Verified:", public.resolve())
PY
  echo "Static directory: $folder/public"
)
```

Контрольные суммы также доступны в [SHA256SUMS версии beta 5](https://andrei-s96s.github.io/kinopult/v0.1.0-beta.5/SHA256SUMS). Скачивание архива вручную не использует механизм Lampa addPluginParams.

### 2. Запустить локальную раздачу JS

Подставьте путь, который напечатала предыдущая команда, и **реальный локальный IPv4 сервера** вместо примера 192.168.1.50. Порт 7374 — только для статического файла (он отделён от 7373, используемого API Seedpipe). Не запускайте второй сервер на занятом порту; выберите свободный порт.

```bash
python3 -m http.server 7374 --bind 192.168.1.50 --directory /path/to/public
```

Оставьте этот терминал открытым для проверки. Python HTTP Server подходит для локального теста в доверенной сети; для постоянной работы используйте штатный веб-сервер NAS, nginx или Caddy с каталогом public как корнем сайта. Разрешите TCP/7374 только локальным клиентам. Не публикуйте домашний каталог, .env, настройки Seedpipe, логи, DB или токены. Не открывайте 7374/7373 наружу. Отдельный BitTorrent-порт TCP/UDP не относится к раздаче JS или API.

### Windows (PowerShell, при установленном Python 3)

```powershell
$dir = Join-Path $env:USERPROFILE ("kinopult-beta5-" + [guid]::NewGuid())
New-Item -ItemType Directory -Path $dir | Out-Null
$zip = Join-Path $dir 'kinopult.zip'
Invoke-WebRequest 'https://andrei-s96s.github.io/kinopult/v0.1.0-beta.5/kinopult-0.1.0-beta.5.zip' -OutFile $zip
if ((Get-FileHash $zip -Algorithm SHA256).Hash.ToLower() -ne '941ec7e7ec21a6ab0f484bd758ffc7870e356a62d2187486eea7b31bd22992c2') { throw 'SHA-256 mismatch' }
Expand-Archive $zip -DestinationPath (Join-Path $dir 'unpacked')
$src = Join-Path $dir 'unpacked'
if ((Get-FileHash (Join-Path $src 'kinopult.js') -Algorithm SHA256).Hash.ToLower() -ne 'af2149be268cbff16c34d30cd1d456e562698b9de25802cedded88a116c03abf') { throw 'JS SHA-256 mismatch' }
$public = Join-Path $dir 'public'
New-Item -ItemType Directory $public | Out-Null
foreach ($name in @('kinopult.js','LICENSE','NOTICE','THIRD-PARTY-LICENSES.txt')) {
    Copy-Item (Join-Path $src $name) $public
}
# Замените пример IP своим адресом:
py -3 -m http.server 7374 --bind 192.168.1.50 --directory $public
```

Не разрешайте доступ к Python в публичной сети Windows Firewall. Если команды завершаются ошибкой, не переходите к установке.

### 3. Подключить Lampa

1. Проверьте с другого устройства своей LAN, что открывается http://192.168.1.50:7374/kinopult.js (подставьте настоящий IPv4).
2. Завершите просмотр. Отключите оригинальное расширение Seedpipe и ранее установленный внешний КиноПульт.
3. Настройки Lampa → Расширения → Добавить плагин:
   `http://192.168.1.50:7374/kinopult.js?v=0.1.0-beta.5`
4. Перезапустите Lampa; укажите **отдельный** адрес API Seedpipe (например, http://192.168.1.50:7373) и подключитесь по коду либо введите собственный токен. Проверьте соединение.
5. Если ТВ или веб-версия блокирует HTTP, не выключайте защиту браузера. Используйте поддерживаемую локальную установку Lampa или настроенный доверенный HTTPS с сертификатом для локального адреса. Нельзя гарантировать работу любого WebView. При HTTPS по домену параметризация Lampa может вернуться.

### 4. Проверка и обновление

- Смотрите только URL **без персональных параметров** в своих сетевых инструментах. Не публикуйте логи запросов. При локальном IPv4 в проверенном исходнике URL не дополняется email.
- Проверьте запуск, историю и продолжение на разрешённом материале. Самостоятельная раздача не меняет JS или настройки Seedpipe.
- Для обновления скачайте новый закреплённый релиз и сверьте SHA256SUMS. Не заменяйте файл в процессе просмотра. На локальном IP Lampa может не добавлять cache-buster, поэтому меняйте версию в ?v=… или путь к JS. При откате верните предыдущий проверенный файл.
- Самостоятельный хостинг изолирует **доставку файла**, а не все действия Lampa: авторизация CUB, метаданные, сторонние расширения и BitTorrent имеют собственные сетевые обращения. Другие плагины исполняются в той же среде — устанавливайте только доверенные. HTTP в LAN не шифруется.

## English

In the [examined Lampa loader](https://github.com/yumata/lampa-source/blob/b0d346324d3a87f4669136a2df98d64608f52be5/src/core/plugins.js#L141-L162), non-IPv4 plugin URLs may be augmented with the signed-in CUB account email (Base64, not encryption), logged, origin and reset parameters **before** the script executes. The external hosting service may receive them. KinoPult does not use them or intentionally send analytics/history to its developer. Different Lampa builds can behave differently.

For a privacy-conscious installation, download the ZIP from [the pinned beta 5 package](https://andrei-s96s.github.io/kinopult/v0.1.0-beta.5/kinopult-0.1.0-beta.5.zip), verify the archive and script against [SHA256SUMS](https://andrei-s96s.github.io/kinopult/v0.1.0-beta.5/SHA256SUMS), and place **only** kinopult.js, LICENSE, NOTICE and THIRD-PARTY-LICENSES.txt in a dedicated static web root. For a short LAN-only test, run Python 3 with `python3 -m http.server 7374 --bind 192.168.1.50 --directory /path/to/public` (substitute your actual private IPv4 and directory). Windows PowerShell instructions are above. Restrict access to your trusted LAN; use an appropriate production static server for ongoing hosting. Never serve config files, logs, tokens or your home directory.

Disable the original Seedpipe plugin and the previous remote KinoPult entry after playback ends, add `http://192.168.1.50:7374/kinopult.js?v=0.1.0-beta.5` to Lampa, restart, and select your own Seedpipe API origin and management token in KinoPult settings. Do not bypass browser mixed-content or local-network protections. Self-hosting the script avoids the external file request from Lampa; it does not make other Lampa/Seedpipe traffic anonymous. Update manually by checking new version hashes and changing the versioned URL.
