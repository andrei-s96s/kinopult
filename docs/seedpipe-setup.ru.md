# Seedpipe + КиноПульт: установка и настройка

[К README](../README.md) · [Как пользоваться КиноПультом](guide.ru.md) · [Совместимость](compatibility.md)

## Почему Seedpipe, а не TorrServer?

[TorrServer](https://github.com/YouROK/TorrServer) — зрелый сервер потокового воспроизведения с развитой экосистемой. Если он устраивает вас, удалять его не нужно: обычный способ просмотра в Lampa остаётся доступным.

КиноПульт построен на [Seedpipe](https://github.com/lieranderl/seedpipe), потому что нам важен не только запуск фильма:

- Единое состояние просмотра на сервере: точная позиция файла, длительность, просмотрено/не просмотрено. Это основа полок «Продолжить» и «Следующая серия».
- Автоматическая предзагрузка с учётом скорости и потребности видео, а также информация о буфере и состоянии источника.
- REST API с управлением библиотекой, метаданными и воспроизведением, токеном управления и временными подписанными ссылками на видео.
- Поддержка локального сервера на ПК, NAS и Android TV; независимость от внешнего сервера КиноПульта.

У TorrServer тоже есть кэш и учёт прогресса; его API отличается. КиноПульт не является универсальным клиентом TorrServer: смена порта на 8090 не добавит совместимости. Нет утверждения, что Seedpipe быстрее при любой сети, раздаче или железе. Сравнение авторов Seedpipe [здесь](https://github.com/lieranderl/seedpipe/blob/v1.4.0/docs/vs-torrserver.md); это измерения upstream, а не независимый тест КиноПульта.

## 1. Выбрать устройство

- Один ТВ с Android: можно установить Seedpipe непосредственно на него.
- LG webOS, Samsung Tizen, другой телевизор либо несколько устройств: обычно удобнее постоянно доступный компьютер/NAS в локальной сети.
- ПК должен оставаться включённым во время просмотра. Подключение по Ethernet желательно, но не обязательно.

Базовая версия, на которой сделана beta КиноПульта: **Seedpipe 1.4.0**. Новые версии устанавливайте из [официальных релизов](https://github.com/lieranderl/seedpipe/releases), проверяя совместимость. Не понижайте рабочую версию только ради beta без резервной копии. Это руководство сверено с [документацией v1.4.0](https://github.com/lieranderl/seedpipe/blob/v1.4.0/docs/install.md).

## 2. Установить Seedpipe

### macOS (Intel или Apple Silicon)

При установленном [Homebrew](https://brew.sh/):

```bash
brew install lieranderl/seedpipe/seedpipe
seedpipe --version
```

Без Homebrew скачайте macOS universal archive из официального релиза, сверив SHA256SUMS.

### Debian / Ubuntu / другой Linux

Установите бинарник для своей архитектуры. Пример ниже — x86_64, версия 1.4.0 (замените значение на выбранный релиз; для ARM64 — linux-aarch64).

```bash
v=1.4.0
arch=linux-x86_64
base="https://github.com/lieranderl/seedpipe/releases/download/v$v"
curl -fLO "$base/seedpipe-$v-$arch.tar.gz"
curl -fLO "$base/SHA256SUMS"
grep -F "seedpipe-$v-$arch.tar.gz" SHA256SUMS | sha256sum -c - &&
tar -xzf "seedpipe-$v-$arch.tar.gz" &&
sudo install -m 755 "seedpipe-$v-$arch/seedpipe" /usr/local/bin/seedpipe &&
seedpipe --version
```

### Windows

При установленном [Scoop](https://scoop.sh/) в PowerShell:

```powershell
scoop bucket add seedpipe https://github.com/lieranderl/scoop-seedpipe
scoop install seedpipe
seedpipe --version
```

Или скачайте официальный Windows ZIP (x86_64 / arm64), проверьте его через Get-FileHash -Algorithm SHA256, распакуйте и запускайте seedpipe.exe из этой папки. Руководство по автозапуску Windows — [Run as a service](https://github.com/lieranderl/seedpipe/blob/v1.4.0/docs/guide.md#run-as-a-service).

### Docker (Linux/NAS)

Пример для отдельного сервера; замените 192.168.1.50 на его фактический LAN-IP и версию на выбранную. Не запускайте второй контейнер, если Seedpipe уже работает.

```bash
mkdir -p ~/seedpipe-docker
cd ~/seedpipe-docker
umask 077
test -f .env || printf 'SEEDPIPE_TOKEN=%s\n' "$(openssl rand -hex 32)" > .env
cat > compose.yaml <<'EOF'
services:
  seedpipe:
    image: ghcr.io/lieranderl/seedpipe:1.4.0
    restart: unless-stopped
    command: ["serve","--web-ui","--no-upnp","--no-natpmp","--cors-origin","*"]
    environment:
      SEEDPIPE_TOKEN: ${SEEDPIPE_TOKEN:?set token in .env}
    ports:
      - "192.168.1.50:7373:7373"
      - "6881:6881/tcp"
      - "6881:6881/udp"
    volumes:
      - seedpipe:/data
volumes:
  seedpipe:
EOF
docker compose config --quiet
docker compose up -d
docker compose ps
```

Откройте http://192.168.1.50:7373/ui с реальным адресом. Токен находится в локальном .env. Не отправляйте его в чат. Том seedpipe хранит библиотеку и прогресс, не удаляйте его при обновлении. Разрешите управление только нужным клиентам LAN; учитывайте правила Docker на хосте.

### Android TV / ТВ-приставка

1. Скачайте официальный seedpipe-tv-X.Y.Z.apk из [Releases](https://github.com/lieranderl/seedpipe/releases) и сверьте контрольную сумму.
2. Установите APK штатным способом на ТВ (доверенный источник), откройте Seedpipe.
3. Settings → Phone and service → **Web apps**. Если Lampa работает на другом устройстве, включите также **Control from network**.
4. На экране Phone найдите адрес сервера и полный токен управления. Если обе программы на том же ТВ — обычно http://127.0.0.1:7373; для другого устройства нужен LAN-IP. В КиноПульте вводите только origin, без /api/v1.
5. Не удаляйте Seedpipe после запуска. [Инструкция Android TV](https://github.com/lieranderl/seedpipe/blob/v1.4.0/docs/android-tv.md).

На LG/Samsung не устанавливайте Android APK: используйте Seedpipe на отдельном устройстве и Lampa как клиент. Универсальная работа beta на всех ТВ не подтверждена.

## 3. Настроить сервер (macOS/Linux/Windows, если не Docker/TV)

Для **новой** установки создайте config.json по пути:

- Linux: ~/.config/seedpipe/config.json (или $XDG_CONFIG_HOME/seedpipe/config.json)
- macOS: ~/Library/Application Support/seedpipe/config.json
- Windows: %APPDATA%\seedpipe\config.json

Если файл уже существует, сначала сохраните его копию и объедините параметры, не затирая состояние. Сгенерируйте уникальный токен локально (например, openssl rand -hex 32). Пример JSON для отдельного сервера с ТВ:

```json
{
  "listen": "192.168.1.50:7373",
  "web_ui": true,
  "lan_control": true,
  "token": "REPLACE_WITH_YOUR_RANDOM_TOKEN",
  "cors_origins": ["*"],
  "profile": "desktop",
  "cache": "256MiB",
  "no_upnp": true,
  "no_natpmp": true
}
```

Замените IP и токен; **не используйте примерный токен**. На одном устройстве с Lampa используйте 127.0.0.1:7373 и lan_control: false. Предпочтительнее указать точный origin страницы Lampa вместо "*" (в нативных оболочках он может отличаться; смотрите [upstream Lampa guide](https://github.com/lieranderl/seedpipe/blob/v1.4.0/docs/lampa.md)). Защитите файл правами только своему пользователю (chmod 600 на Unix). Разрешите TCP/7373 только с нужных локальных устройств в межсетевом экране.

Запустите в терминале:

```bash
seedpipe doctor
seedpipe serve
```

Если сервер настроен и работает, остановите именно этот тестовый процесс Ctrl+C (не действующий просмотр) и включите автозапуск на macOS/Linux:

```bash
seedpipe service install
seedpipe service status
```

Служба запускается при входе пользователя. Не используйте одновременно brew services и seedpipe service. Для Linux NAS с автозапуском до входа пользователя используйте [официальную system-wide unit](https://github.com/lieranderl/seedpipe/blob/v1.4.0/docs/guide.md#run-as-a-service), для Windows — официальный описанный способ со службой.

## 4. Проверка и параметры просмотра

1. На сервере откройте http://<адрес-сервера>:7373/ui (локально или в своей LAN), введите свой токен.
2. В настройках Seedpipe проверьте порт, память, доступность сервера. Начните с 64–256 MiB кэша на ресурсоограниченном устройстве или 256–512 MiB на ПК/NAS с достаточной RAM. Не выделяйте всю свободную память: кэш данных — не полный RSS процесса.
3. В настройках КиноПульта оставьте предзагрузку **Авто**. Увеличивайте кэш постепенно, если видите ошибки ожидания на легально доступном видео; увеличение кэша не создаёт недостающих пиров. Не меняйте параметры посреди просмотра.
4. Порт 7373/TCP — API, веб-интерфейс, видео. 6881 TCP/UDP — стандартный порт пиров, настраивается отдельно; он не нужен для подключения Lampa. Порт управления в Интернет **не пробрасывать**. Убедитесь, что нет старых правил проброса. HTTP содержит токен в запросах, поэтому только доверенная LAN; для удалённого доступа — аутентифицированный HTTPS/VPN.

## 5. Подключить КиноПульт к Lampa

1. Отключите штатное расширение Seedpipe (если установлено). TorrServer можно оставить для обычных кнопок Lampa.
2. Настройки → Расширения → Добавить плагин:
   https://andrei-s96s.github.io/kinopult/kinopult.js
   Для установки конкретной beta 4 используйте [версионную ссылку](https://andrei-s96s.github.io/kinopult/v0.1.0-beta.4/kinopult.js).
   Если важна приватность, вместо внешнего URL используйте [локальный JS по IPv4](self-hosting.md): Lampa может добавлять email в URL стороннего файла ещё до запуска плагина.
3. Полностью перезапустите Lampa. Настройки → **КиноПульт · Seedpipe**.
4. Введите адрес своего сервера и полный management token (не одноразовый код). Нажмите **Проверить подключение**.
5. Откройте карточку, попробуйте кнопку Seedpipe на материале, который вправе воспроизводить, проверьте продолжение после выхода. Убедитесь, что обычное воспроизведение по-прежнему работает.

## 6. Диагностика

- API не отвечает: проверьте IP/порт, службу, межсетевой экран и доступ с ТВ. Если комп ушёл в сон, сервер может быть недоступен.
- 401: токен не совпадает. 403: проверьте LAN control и разрешённый origin. Не отключайте проверки браузера.
- Локальный HTTP из веб-версии Lampa по HTTPS может блокироваться политикой браузера. Варианты: поддерживаемая оболочка Lampa, доверенный локальный HTTPS или предусмотренный Seedpipe способ подключения.
- Медленный запуск: откройте диагностику буфера. Проверяйте реальные скорость и буфер, кодек, источник. Не обещаем ускорение любой раздачи.
- Подробнее: [Seedpipe Guide](https://github.com/lieranderl/seedpipe/blob/v1.4.0/docs/guide.md), [HTTP API](https://github.com/lieranderl/seedpipe/blob/v1.4.0/docs/http-api.md), [КиноПульт FAQ](guide.ru.md).

Seedpipe и КиноПульт не предоставляют библиотеку контента. Используйте их только для материалов, которые вправе просматривать и передавать. Не публикуйте токены, ссылки на потоки и историю просмотров в Issues.
