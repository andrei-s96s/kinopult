# Выпуск версий / release workflow

КиноПульт распространяется через GitHub Pages, постоянный JS-адрес и закреплённые сборки. GitHub Releases содержит те же проверенные JS, ZIP и SHA256SUMS. Используется встроенный короткоживущий GITHUB_TOKEN только на этапе публикации; токен пользователя, PAT или сервер Seedpipe не нужны.

## Подготовить новую версию

1. Работайте в отдельной ветке. Измените номер в package.json и VERSION в src/kinopult.js, добавьте запись в CHANGELOG.md.
2. Выполните `npm run release:prepare` (Node.js и Python 3). Команда создаёт три JS-копии, новый закреплённый ZIP и SHA256SUMS; существующая версия не перезаписывается. Если сборка ещё не опубликована и её надо изменить, удалите только собственные непубликовавшиеся артефакты новой версии, затем пересоберите.
3. Обновите текущую версию и ссылки в README (RU/EN), сайте, руководствах и совместимости. Вставьте выведенные контрольные суммы в self-hosting.md; оставьте ссылки на предыдущий проверенный выпуск. Описание новых возможностей и ограничений пишется вручную.
4. Запустите `npm run check`, `npm test` и `npm run release:check`. Последняя команда сверяет архив, JS, уведомления, контрольные суммы и версии в пользовательских документах.
5. Откройте PR. После зелёных тестов и проверки кода продвиньте утверждённый коммит в main. Сборка GitHub Pages из main/docs обновит постоянную ссылку.

## Автоматический GitHub Release

Workflow **Publish KinoPult release** запускается при изменении версии на main, при теге формата vX.Y.Z или vX.Y.Z-beta.N, либо вручную из Actions на main. Только текущий утверждённый коммит main допускается к публикации; случайный старый тег не продвинет публичную ссылку назад.

Проверки выполняются с правами чтения. Отдельный job публикации получает только contents:write, создаёт draft release, загружает ровно три артефакта, скачивает их обратно и сравнивает байты и SHA-256. Только затем публикует release (beta как prerelease). Уже существующий выпуск с одинаковыми файлами не меняется; отличающийся архив, старый тег или незавершённый draft требуют ручной проверки. Не переписывайте теги или закреплённые версии.

GitHub Pages остаётся в прежнем режиме main/docs — workflow не меняет main, настройки сайта или токены. Публикация из PR не происходит. Не запускайте ручной релиз, пока предыдущий кандидат не проверен.

## Проверка после выпуска

- Откройте сайт и постоянный JS, сравните SHA-256 с закреплённым JS и ZIP. Проверьте, что tag/release и сайт содержат ту же версию.
- Перезапускайте Lampa только после окончания просмотра. При проблеме воспользуйтесь предыдущим закреплённым URL — не очищайте всё приложение ради обновления.
- Реальное воспроизведение и тесты на физических ТВ не следуют автоматически из зеленого CI.

## English summary

Prepare a version on a branch with `npm run release:prepare`, update release notes and current documentation, then run `npm run check`, `npm test`, and `npm run release:check`. After review, advance main; its existing GitHub Pages publication updates the rolling JS. The release workflow validates the current main commit and publishes the identical verified JS, ZIP and SHA256SUMS after a draft/download check. The same workflow can run on an exact current tag or via Actions. It never overwrites a pinned release or pushes to main. No PAT or external server credential is used.
