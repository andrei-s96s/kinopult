/*!
 * KinoPult for Seedpipe — independently modified Lampa integration.
 * Based on Seedpipe v1.4.0, integrations/lampa/seedpipe.js.
 * Copyright 2026 The seedpipe authors and KinoPult contributors.
 * SPDX-License-Identifier: Apache-2.0
 * Modified: TV UI, resume and history, pause screensaver, diagnostics,
 *   local server configuration, credential isolation and request caching.
 * Access/claim protocol adapted from Seedpipe v1.10.1 (Apache-2.0).
 * Upstream: https://github.com/lieranderl/seedpipe/tree/v1.4.0
 * Not an official or endorsed Seedpipe or Lampa release.
 */
(function () {
    'use strict';

    if (window.seedpipe_plugin_ready) return;
    window.seedpipe_plugin_ready = true;

    /** seedpipe's version: its build writes it here when it embeds this file
     *  (crates/httpd/build.rs); a copy taken from the source says "dev". */
    var VERSION = '0.1.0-beta.5';
    if (VERSION.charAt(0) === '@') VERSION = 'dev';
    /** Containers Lampa's players are asked to open. */
    var VIDEO = ['mkv', 'mk3d', 'mp4', 'm4v', 'avi', 'mov', 'webm', 'ts', 'm2ts', 'mts', 'm2t', 'trp', 'tp', 'wmv', 'asf',
        'mpg', 'mpeg', 'm2v', 'vob', 'ogv', '3gp', '3g2', 'divx', 'flv', 'rm', 'rmvb', 'dat'];
    /** Playback links live this long (the server's maximum), so a long film never outlives its URL. */
    var LINK_TTL = 43200;
    /** How long a magnet may take to resolve before the plugin gives up. */
    var RESOLVE_LIMIT_MS = 180000;
    /** Resume positions are sent at most this often while a file plays. */
    var RESUME_EVERY_MS = 15000;

    // The script host distributes code only. It must never be inferred as
    // the user's management API origin (especially for a hosted extension).
    var SCRIPT_URL = '';
    try {
        var scriptSource = document.currentScript && document.currentScript.src;
        if (scriptSource) SCRIPT_URL = scriptSource.split('?')[0].split('#')[0];
    } catch (_) {}
    var SCRIPT_ORIGIN = 'http://127.0.0.1:7373';

    var ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M15 14.5v6l5-3z" fill="currentColor"/></svg>';

    // ------------------------------------------------------------------ text

    var TEXT = {
        seedpipe_name: 'КиноПульт',
        seedpipe_instruction: 'Кнопка Seedpipe на карточке открывает поиск раздач для просмотра через Seedpipe. Адрес сервера и токен задаются в «Настройки → КиноПульт · Seedpipe».',
        seedpipe_url: 'Адрес сервера',
        seedpipe_url_descr: 'Например http://127.0.0.1:7373 для Seedpipe на том же устройстве или http://192.168.1.50:7373 в домашней сети. Пусто: только локальный адрес.',
        seedpipe_token: 'Токен управления',
        seedpipe_token_descr: 'Ручной вариант: полный токен управления, не двузначный код. Токен привязан к выбранному адресу.',
        seedpipe_intercept: 'Использовать Seedpipe в общем поиске',
        seedpipe_intercept_descr: 'Влияет на запуск из общего поиска. На карточке кнопки «Seedpipe» и «Торренты» всегда работают отдельно.',
        seedpipe_keep: 'Сохранять раздачи в Seedpipe',
        seedpipe_keep_descr: 'Раздача, которую вы смотрите, остаётся в Seedpipe с постером и позицией просмотра. Выкл.: раздача воспроизводится без сохранения и удаляется через 5 минут после окончания просмотра.',
        seedpipe_prebuffer: 'Буфер перед воспроизведением',
        seedpipe_resume_release: 'Продолжить с позиции другой раздачи',
        seedpipe_same_cut: 'Только для той же монтажной версии фильма',
        seedpipe_duration_differs: 'У этой раздачи другая длительность',
        seedpipe_details: 'Что внутри файла',
        seedpipe_details_missing: 'Данные о встроенных дорожках недоступны',
        seedpipe_details_sidecar: 'Внешние субтитры',
        seedpipe_details_video: 'Видео',
        seedpipe_details_audio: 'Звук',
        seedpipe_details_subtitle: 'Субтитры',
        seedpipe_prepare: 'Подготовить к просмотру',
        seedpipe_preparing: 'Подготовка',
        seedpipe_prepared: 'Готово к просмотру',
        seedpipe_prepare_waiting: 'Ожидание данных',
        seedpipe_prebuffer_descr: 'Сколько видео загрузить до открытия плеера. «Авто» ждёт ровно столько, сколько нужно вашему соединению: несколько секунд на быстром, дольше на медленном. «Выкл.» запускает сразу, но возможны паузы в начале.',
        seedpipe_prebuffer_auto: 'Авто',
        seedpipe_prebuffer_measuring: 'измерение',
        seedpipe_prebuffer_off: 'Выкл.',
        seedpipe_seconds: 'с',
        seedpipe_test: 'Проверить соединение',
        seedpipe_connected: 'Подключено к Seedpipe',
        seedpipe_empty: 'Ваши торренты Seedpipe',
        seedpipe_empty_descr: 'Здесь появятся торренты, просмотренные через Seedpipe, начатые первыми.',
        seedpipe_mytorrents: 'Показывать в «Мои торренты»',
        seedpipe_mytorrents_descr: 'Страница «Торренты» Lampa показывает торренты Seedpipe. Выкл.: у Seedpipe свой пункт меню.',
        seedpipe_delete_descr: 'Также забывает, где вы остановились',
        seedpipe_play: 'Смотреть через Seedpipe',
        seedpipe_delete: 'Удалить из Seedpipe',
        seedpipe_deleted: 'Удалено',
        seedpipe_added: 'Добавлено в Seedpipe',
        seedpipe_resolving: 'Получение данных торрента от пиров…',
        seedpipe_no_video: 'В этом торренте нет видеофайлов',
        seedpipe_no_link: 'У этого результата нет magnet или ссылки на .torrent',
        seedpipe_too_slow: 'Загрузка медленнее, чем нужно видео: возможны паузы',
        seedpipe_mark_watched: 'Отметить просмотренным',
        seedpipe_mark_unwatched: 'Сбросить прогресс',
        seedpipe_err_unreachable: 'Seedpipe недоступен. Проверьте адрес, что в приложении на ТВ включены Web apps (или serve --cors-origin) и что Lampa открыта по http.',
        seedpipe_err_down: 'Seedpipe не запущен. Откройте приложение Seedpipe на ТВ (или запустите seedpipe serve) и повторите.',
        seedpipe_err_blocked: 'Seedpipe запущен, но не разрешает этой странице обращаться к нему. Включите Web apps в приложении на ТВ (или serve --cors-origin).',
        seedpipe_err_token: 'Seedpipe не принял токен. Введите его в Настройки > Seedpipe.',
        seedpipe_err_local: 'Seedpipe отвечает только своему устройству. Включите Control from network в приложении на ТВ (или serve --lan-control).',
        seedpipe_err_metadata: 'Ни один пир не прислал данные торрента. Попробуйте другую раздачу.',
        seedpipe_err_fetch: 'Seedpipe не смог скачать .torrent-файл этого результата.'
    };

    function t(key) {
        return Object.prototype.hasOwnProperty.call(TEXT, key) ? TEXT[key] : Lampa.Lang.translate(key);
    }

    var ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\'': '&#39;', '$': '&#36;', '{': '&#123;' };

    /**
     * `text` as HTML, for Lampa's templates and notices, which take markup.
     * Template.get substitutes with String.replace, so `$` (`$&` repeats the
     * placeholder) and `{` (a later placeholder) are escaped too.
     */
    function escapeHtml(text) {
        return String(text === undefined || text === null ? '' : text).replace(/[&<>"'${]/g, function (c) {
            return ENTITIES[c];
        });
    }

    /**
     * `text` without tags, as Lampa clears torrent file names: for titles
     * Lampa shows as text in one place and puts in markup in another (the
     * player's title and playlist, subtitle names), where an entity would
     * show as written.
     */
    function plainText(text) {
        return String(text === undefined || text === null ? '' : text).replace(/<[^>]*>?/g, '');
    }

    // ------------------------------------------------------------- settings

    /** Only an explicitly configured HTTP(S) origin, no embedded userinfo
     * or paths/queries. Never send a stored credential to the code host. */
    function kinoNormalizeServer(value) {
        var url = String(value || '').trim();
        var m = /^(https?):\/\/(\[[0-9a-f:.]+\]|[a-z0-9.-]+)(?::(\d{1,5}))?\/?$/i.exec(url);
        if (!m) return '';
        var host = m[2].toLowerCase(), port = m[3] ? Number(m[3]) : 0;
        if (m[3] && (port < 1 || port > 65535)) return '';
        if (/^(?:github\.com|raw\.githubusercontent\.com|[a-z0-9.-]+\.github\.io)$/.test(host)) return '';
        return m[1].toLowerCase() + '://' + host + (m[3] ? ':' + port : '');
    }

    function server() {
        var url = String(Lampa.Storage.get('kinopult_server', '') || '').trim() || SCRIPT_ORIGIN;
        return kinoNormalizeServer(url);
    }

    function token() {
        var base = server();
        if (!base || Lampa.Storage.get('kinopult_token_origin', '') !== base) return '';
        return String(Lampa.Storage.get('kinopult_control_token', '') || '').trim();
    }

    function kinoServerChanged() {
        kinoPairCancel();
        var base = server();
        if (Lampa.Storage.get('kinopult_token_origin', '') !== base) {
            Lampa.Storage.set('kinopult_control_token', '');
            Lampa.Storage.set('kinopult_token_origin', '');
            Lampa.Noty.show(base ? 'Адрес изменён. Введите токен для этого сервера.' : 'Укажите корректный HTTP(S) адрес Seedpipe.');
        }
        kinoInvalidateLibrary();
    }

    function kinoTokenChanged() {
        kinoPairCancel();
        var base = server();
        if (!base) {
            Lampa.Storage.set('kinopult_control_token', '');
            Lampa.Storage.set('kinopult_token_origin', '');
            Lampa.Noty.show('Сначала задайте корректный адрес Seedpipe.');
        } else Lampa.Storage.set('kinopult_token_origin', base);
        kinoInvalidateLibrary();
    }

    // ----------------------------------------------------------- access pair

    // Explicit settings action only. No pairing during initialization, playback,
    // a failed authorization, or an ordinary connection test. A pair attempt
    // owns its origin and secret; a new attempt/address/credential cancels it.
    var kinoPairing = null;
    var KINO_PAIR_LIMIT_MS = 10 * 60 * 1000;
    var KINO_PAIR_EVERY_MS = 2000;

    function kinoPairCancel() {
        var ctx = kinoPairing;
        kinoPairing = null;
        if (!ctx) return;
        ctx.cancelled = true;
        clearTimeout(ctx.timer);
        clearTimeout(ctx.expiryTimer);
        if (ctx.abort) ctx.abort.abort();
        if (ctx.cleanup) ctx.cleanup();
        ctx.secret = '';
        ctx.auth = '';
    }

    function kinoPairCurrent(ctx) {
        return !!ctx && kinoPairing === ctx && !ctx.cancelled &&
            kinoShelfAllowed() && server() === ctx.base && token() === ctx.auth && (!ctx.owns || ctx.owns());
    }

    function kinoPairActive(ctx) {
        if (kinoPairCurrent(ctx) && Date.now() < ctx.deadline) return true;
        if (kinoPairing === ctx) {
            if (kinoPairCurrent(ctx)) kinoPairEnd(ctx, 'expired');
            else kinoPairCancel();
        }
        return false;
    }

    function kinoPairEnd(ctx, state) {
        if (!kinoPairCurrent(ctx)) {
            if (kinoPairing === ctx) kinoPairCancel();
            return;
        }
        var report = ctx.report;
        kinoPairCancel();
        report(state);
    }

    function kinoPairRequest(ctx, method, path, body, bearer, done) {
        // Fetch refuses redirects rather than forwarding a claim secret in a
        // 307/308 body. Neither cookie credentials nor referrer are necessary.
        if (!kinoPairActive(ctx)) return;
        var headers = { Accept: 'application/json' };
        var options = { method: method, headers: headers, credentials: 'omit',
            redirect: 'error', cache: 'no-store', referrerPolicy: 'no-referrer' };
        if (body) {
            headers['Content-Type'] = 'application/json';
            options.body = JSON.stringify(body);
        }
        if (bearer) headers.Authorization = 'Bearer ' + bearer;
        if (ctx.abort) options.signal = ctx.abort.signal;
        try {
            window.fetch(ctx.base + path, options).then(function (response) {
                if (!kinoPairActive(ctx)) return;
                // Reject response URL mismatch as a second check. Never follow
                // a URL supplied by an access request or claim response.
                if (response.redirected || response.url !== new URL(ctx.base + path).href)
                    return done(0, null);
                return response.json().then(function (json) {
                    if (kinoPairActive(ctx)) done(response.status, json);
                }, function () {
                    if (kinoPairActive(ctx)) done(response.status, null);
                });
            }).catch(function () {
                if (kinoPairActive(ctx)) done(0, null);
            });
        } catch (_) {
            if (kinoPairActive(ctx)) done(0, null);
        }
    }

    function kinoPairSchedule(ctx) {
        if (!kinoPairActive(ctx)) return;
        ctx.timer = setTimeout(function () {
            if (!kinoPairActive(ctx)) return;
            kinoPairRequest(ctx, 'POST', '/api/v1/access/claim', { secret: ctx.secret }, '', function (status, answer) {
                if (!kinoPairActive(ctx)) return;
                if (status === 404) return kinoPairEnd(ctx, 'expired');
                if (status !== 200 || !answer) return kinoPairEnd(ctx, status === 403 ? 'forbidden' : 'failed');
                if (answer.status === 'pending') return kinoPairSchedule(ctx);
                if (answer.status === 'denied') return kinoPairEnd(ctx, 'denied');
                var granted = answer.token;
                if (answer.status !== 'allowed' || typeof granted !== 'string' ||
                    !granted || granted.length > 4096 || /[\s\x00-\x1f\x7f]/.test(granted))
                    return kinoPairEnd(ctx, 'failed');
                // An allowed token is not saved before a read-only credential
                // check against precisely the same selected server succeeds.
                kinoPairRequest(ctx, 'GET', '/api/v1/torrents?limit=1', null, granted, function (check, list) {
                    if (!kinoPairActive(ctx)) return;
                    if (check !== 200 || !Array.isArray(list)) return kinoPairEnd(ctx, 'verify');
                    var report = ctx.report;
                    var base = ctx.base;
                    kinoPairCancel();
                    Lampa.Storage.set('kinopult_control_token', granted);
                    Lampa.Storage.set('kinopult_token_origin', base);
                    kinoInvalidateLibrary();
                    report('allowed');
                });
            });
        }, KINO_PAIR_EVERY_MS);
    }

    function kinoPairStart(report, owns, cleanup) {
        kinoPairCancel();
        var base = server();
        if (!kinoShelfAllowed() || !base) return report('invalid');
        // Browsers may reject LAN HTTP from an HTTPS application. Never
        // silently downgrade the page/target, bypass CORS, or guess a port.
        var loopback = /^http:\/\/(?:127(?:\.\d{1,3}){3}|localhost|\[::1\])(?::\d+)?$/i;
        if (window.location && window.location.protocol === 'https:' &&
            /^http:/i.test(base) && !loopback.test(base)) return report('mixed');
        if (typeof window.fetch !== 'function') return report('unsupported');
        var ctx = { base: base, auth: token(), secret: '', report: report, cancelled: false,
            owns: owns, cleanup: cleanup, deadline: Date.now() + KINO_PAIR_LIMIT_MS, abort: typeof window.AbortController === 'function' ? new window.AbortController() : null };
        kinoPairing = ctx;
        ctx.expiryTimer = setTimeout(function () { kinoPairEnd(ctx, 'expired'); }, KINO_PAIR_LIMIT_MS);
        report('asking');
        kinoPairRequest(ctx, 'POST', '/api/v1/access/ask', { name: 'KinoPult' }, '', function (status, asked) {
            if (!kinoPairActive(ctx)) return;
            if (status === 404) return kinoPairEnd(ctx, 'unsupported');
            if (status === 429) return kinoPairEnd(ctx, 'busy');
            if (status === 403) return kinoPairEnd(ctx, 'forbidden');
            if (status !== 201 || !asked || typeof asked.secret !== 'string' ||
                !asked.secret || asked.secret.length > 4096 || !/^[1-9][0-9]$/.test(asked.code) ||
                typeof asked.code !== 'string' || !isFinite(asked.expires_in_secs) || Number(asked.expires_in_secs) <= 0)
                return kinoPairEnd(ctx, 'failed');
            ctx.secret = asked.secret;
            var lifetime = Math.min(KINO_PAIR_LIMIT_MS, Number(asked.expires_in_secs) * 1000);
            ctx.deadline = Math.min(ctx.deadline, Date.now() + lifetime);
            clearTimeout(ctx.expiryTimer);
            ctx.expiryTimer = setTimeout(function () { kinoPairEnd(ctx, 'expired'); }, Math.max(0, ctx.deadline - Date.now()));
            report('code', asked.code);
            kinoPairSchedule(ctx);
        });
    }

    function kinoPairModal() {
        var previous = Lampa.Controller.enabled();
        var messages = {
            asking: 'Запрос доступа к выбранному серверу…',
            code: 'Откройте Seedpipe на вашем сервере. Разрешите доступ только если там показан тот же код.',
            allowed: 'Seedpipe подключён: токен проверен и сохранён для этого адреса.',
            expired: 'Время запроса истекло. Закройте окно и повторите вручную.',
            denied: 'Доступ отклонён. Прежний токен не изменён.',
            unsupported: 'Запрос доступа не поддерживается. Введите полный токен управления вручную.',
            busy: 'Сервер пока не принимает новые запросы. Повторите вручную позже.',
            forbidden: 'Seedpipe не разрешает запрос из этой сети. Проверьте Web apps / Control from network.',
            mixed: 'HTTPS-страница не может безопасно обратиться к LAN по HTTP. Используйте локальный HTTPS или поддерживаемое приложение Lampa. Токен можно задать вручную.',
            invalid: 'Для подключения нужен корректный адрес Seedpipe и взрослый профиль.',
            verify: 'Полученный токен не прошёл проверку на этом сервере. Прежний токен сохранён.',
            failed: 'Запрос не выполнен. Проверьте адрес, CORS, доступ к локальной сети и Seedpipe; используйте ручной токен при необходимости.'
        };
        // Lampa stacks dialogs, and programmatic close()/closeAll() do not
        // invoke onBack. Subscribe to the actual instance and update only its
        // own body node, never Modal.update() (which targets the top dialog).
        var modal = Lampa.Modal;
        var listener = modal.listener;
        var html = $('<div class="broadcast__text"></div>').text(messages.asking);
        var frame = null;
        var watching = false;
        function owns() {
            return frame !== null && modal.opened() && modal.render() === frame;
        }
        function detach() {
            if (!watching) return;
            watching = false;
            listener.remove('close', closed);
            listener.remove('preshow', replaced);
        }
        function cancel() {
            kinoPairCancel();
            detach();
        }
        function closed(event) {
            if (event.active === params) cancel();
        }
        function replaced(event) {
            if (event.active !== params) {
                cancel();
                html.text('Подключение отменено. Для повторного запроса закройте это окно.');
            }
        }
        function back() {
            if (!owns()) return;
            cancel();
            modal.close();
            Lampa.Controller.toggle(previous && previous.name || 'settings');
        }
        var params = {
            title: 'Подключение по коду', size: 'large', mask: true, html: html,
            buttons: [{ name: 'Закрыть / отменить', onSelect: back }],
            buttons_position: 'outside',
            onBack: back
        };
        // Older clients without these lifecycle APIs cannot guarantee the
        // scope of an access attempt. Leave their existing manual token path.
        if (!listener || typeof listener.follow !== 'function' || typeof listener.remove !== 'function' ||
            typeof modal.render !== 'function' || typeof modal.opened !== 'function') {
            Lampa.Noty.show(messages.unsupported);
            return;
        }
        kinoPairCancel();
        modal.open(params);
        frame = modal.render();
        if (!owns()) return;
        watching = true;
        listener.follow('close', closed);
        listener.follow('preshow', replaced);
        kinoPairStart(function (state, code) {
            if (!owns()) { detach(); return; }
            html.text(messages[state]);
            if (state === 'code') html.append($('<div style="font-size:3em;font-weight:bold;margin-top:.5em"></div>').text(code));
            if (state !== 'asking' && state !== 'code') detach();
        }, owns, detach);
    }

    function intercepting() {
        return Lampa.Storage.field('kinopult_intercept') === true;
    }

    /** Whether a torrent played from Lampa is kept, or added as temporary. */
    function keeping() {
        return Lampa.Storage.field('seedpipe_keep') !== false;
    }

    /** 'auto' (the server sizes the buffer from the download rate) or seconds, 0 for Off. */
    function prebufferSeconds() {
        var value = Lampa.Storage.field('seedpipe_prebuffer');
        if (value === 'off') return 0;
        var seconds = parseInt(value, 10);
        return isNaN(seconds) || seconds < 0 ? 'auto' : seconds;
    }

    /**
     * Lampa lists a select's choices in key order, and plain numbers sort
     * before 'auto': the fixed choices are '5s'..'60s' and Off is 'off' so
     * Auto comes first. A number saved by an older plugin becomes its key.
     */
    var PREBUFFER_CHOICES = [5, 10, 15, 20, 30, 45, 60];

    function migratePrebuffer() {
        var saved = String(Lampa.Storage.get('seedpipe_prebuffer', '') || '');
        if (!/^\d+$/.test(saved)) return;
        Lampa.Storage.set('seedpipe_prebuffer', saved === '0' ? 'off' : saved + 's');
    }

    /** "Auto: 12 s", or "Auto: measuring" while the media rate is unknown; '' for a fixed choice. */
    function autoLabel(state) {
        if (!state || !state.auto) return '';
        var known = typeof state.seconds === 'number';
        return t('seedpipe_prebuffer_auto') + ': ' +
            (known ? Math.round(state.seconds) + ' ' + t('seedpipe_seconds') : t('seedpipe_prebuffer_measuring'));
    }

    // ------------------------------------------------------------------ API

    /**
     * One API call. `ok(json, xhr)` gets the parsed body (null when empty);
     * `fail(problem)` gets {status, code, detail, retryAfter}.
     */
    function api(method, path, body, ok, fail, timeout) {
        var headers = {};
        var secret = token();
        var base = server();
        if (!base) {
            if (fail) fail({status: 400, code: 'invalid-server'});
            return null;
        }
        if (!secret) {
            if (fail) fail({status: 401, code: 'token-required'});
            return null;
        }
        headers.Authorization = 'Bearer ' + secret;
        var retries = 0;
        var options = {
            url: base + path,
            type: method,
            headers: headers,
            dataType: 'text',
            timeout: timeout || 30000,
            success: function (text, status, xhr) {
                var json = null;
                if (text) {
                    try {
                        json = JSON.parse(text);
                    } catch (e) {
                        json = null;
                    }
                }
                if (ok) ok(json, xhr);
            },
            error: function (xhr) {
                var problem = problemOf(xhr);
                // No answer at all (not a timeout): the request did not arrive.
                // The TV app's service may be coming back after Android ended
                // it (about a second), so try again before giving up.
                if (!problem.status && xhr.statusText !== 'timeout' && retries < RETRY_DELAYS_MS.length) {
                    setTimeout(function () {
                        if (server() === base && token() === secret) $.ajax(options);
                        else if (fail) fail({status: 401, code: 'token-required'});
                    }, RETRY_DELAYS_MS[retries++]);
                    return;
                }
                if (!fail) return;
                if (problem.status || xhr.statusText === 'timeout') return fail(problem);
                reach(base, function (state) {
                    problem.reach = state;
                    fail(problem);
                });
            }
        };
        if (body !== undefined) {
            options.contentType = 'application/json';
            options.data = JSON.stringify(body);
            options.processData = false;
        }
        return $.ajax(options);
    }

    // The start_ms field was introduced in Seedpipe 1.8. Older 1.x
    // rejects unfamiliar fields; retry with the byte estimate, only once.
    function postTimed(path, body, ok, fail, timeout) {
        var base = server(), auth = token();
        var valid = function () { return base === server() && auth === token(); };
        var success = function (state) { if (valid()) ok(state); else fail({status: 401, code: 'token-required'}); };
        var failed = function (problem) {
            if (!valid()) return fail({status: 401, code: 'token-required'});
            if (problem.status !== 400 || body.start_ms === undefined) return fail(problem);
            var legacy = {};
            Object.keys(body).forEach(function (key) { if (key !== 'start_ms') legacy[key] = body[key]; });
            api('POST', path, legacy, success, fail, timeout);
        };
        return api('POST', path, body, success, failed, timeout);
    }

    /** A plain-http address on this device, which an https page may still call. */
    var LOOPBACK = /^http:\/\/(127(\.\d{1,3}){3}|localhost|\[::1\])(:\d+)?(\/|$)/i;

    /** Waits before each retry of a call that got no answer: 6 s in all. */
    var RETRY_DELAYS_MS = [1000, 2000, 3000];

    /**
     * Why `base` gave no answer: 'down' when nothing listens there, 'blocked'
     * when the server answers but the browser keeps the answer from this page
     * (Web apps off, or an origin it does not list), '' when that cannot be
     * told: no fetch, or an https page that may not ask a plain-http server.
     * A no-cors request for the plugin's own file tells them apart: it is
     * served to anyone, and its answer, though unreadable, shows the server.
     */
    function reach(base, done) {
        var mixed = window.location && window.location.protocol === 'https:' && /^http:/i.test(base) && !LOOPBACK.test(base);
        if (mixed || typeof window.fetch !== 'function') return done('');
        var settled = false;
        var settle = function (state) {
            if (settled) return;
            settled = true;
            done(state);
        };
        setTimeout(function () { settle('down'); }, 4000);
        try {
            window.fetch(base + '/seedpipe.js', { mode: 'no-cors', cache: 'no-store' }).then(
                function () { settle('blocked'); },
                function () { settle('down'); }
            );
        } catch (e) {
            settle('');
        }
    }

    function problemOf(xhr) {
        var problem = { status: xhr.status || 0, code: '', detail: '', retryAfter: 0 };
        try {
            var json = JSON.parse(xhr.responseText);
            problem.code = String(json.type || '').replace('urn:seedpipe:problem:', '');
            problem.detail = json.detail || '';
        } catch (e) { /* not a problem document */ }
        problem.location = (xhr.getResponseHeader && xhr.getResponseHeader('Location')) || '';
        var after = parseInt(xhr.getResponseHeader && xhr.getResponseHeader('Retry-After'), 10);
        if (!isNaN(after)) problem.retryAfter = after;
        return problem;
    }

    /** What to tell the user about a failed call. */
    function explain(problem) {
        if (problem.code === 'invalid-server') return 'Укажите корректный адрес Seedpipe в настройках КиноПульта.';
        if (problem.code === 'token-required') return 'Введите токен управления для выбранного Seedpipe в настройках КиноПульта.';
        if (!problem.status && problem.reach === 'down') return t('seedpipe_err_down');
        if (!problem.status && problem.reach === 'blocked') return t('seedpipe_err_blocked');
        if (!problem.status) return t('seedpipe_err_unreachable');
        if (problem.status === 401 || problem.code === 'too-many-attempts') return t('seedpipe_err_token');
        if (problem.code === 'local-control-only') return t('seedpipe_err_local');
        if (problem.code === 'metadata-timeout' || problem.code === 'metadata-unavailable') return t('seedpipe_err_metadata');
        if (problem.code === 'torrent-fetch-failed') return t('seedpipe_err_fetch') + (problem.detail ? ' (' + problem.detail + ')' : '');
        return problem.detail || ('HTTP ' + problem.status);
    }

    function notify(problem) {
        // Lampa shows a notice as HTML.
        Lampa.Noty.show(escapeHtml(explain(problem)), { style: 'error', time: 6000 });
    }

    // ---------------------------------------------------------------- files

    function extension(name) {
        var dot = name.lastIndexOf('.');
        return dot < 0 ? '' : name.slice(dot + 1).toLowerCase();
    }

    function baseName(file) {
        return file.path[file.path.length - 1] || '';
    }

    /** Natural order: E2 before E10. */
    function naturalKey(text) {
        return text.toLowerCase().replace(/\d+/g, function (digits) {
            return ('0000000000' + digits).slice(-10);
        });
    }

    /** Season and episode from a file's path, as far as its names say. */
    function episodeOf(file, serial) {
        var name = baseName(file);
        var folder = file.path.length > 1 ? file.path[file.path.length - 2] : '';
        var m = name.match(/[Ss](\d{1,2})[ ._-]*[Ee](\d{1,4})/) || name.match(/(?:^|[^\d])(\d{1,2})[xX](\d{1,3})(?:[^\d]|$)/);
        if (m) return { season: parseInt(m[1], 10), episode: parseInt(m[2], 10) };
        if (!serial) return null;
        var e = name.match(/(?:[Ee][Pp]?|[Ee]pisode|[Сс]ерия)[ ._-]*(\d{1,4})/) || name.match(/^(\d{1,3})[ ._-]/);
        if (!e) return null;
        var s = folder.match(/(?:[Ss]eason|[Сс]езон|[Ss])[ ._-]*(\d{1,2})/);
        return { season: s ? parseInt(s[1], 10) : 1, episode: parseInt(e[1], 10) };
    }

    function prettyName(file) {
        var name = baseName(file);
        var dot = name.lastIndexOf('.');
        if (dot > 0) name = name.slice(0, dot);
        return name.replace(/[._]+/g, ' ').replace(/\s+/g, ' ').trim();
    }

    // ------------------------------------------------------------- timeline

    /** Files whose Lampa timeline hash maps to a seedpipe file, for resume sync. */
    var tracked = {};

    function cardTitle(movie) {
        return movie.original_title || movie.original_name || movie.title || movie.name || '';
    }

    /**
     * The Lampa timeline entry for a file: keyed like Lampa's online sources,
     * and linked to the card so progress shows on it whichever source plays.
     */
    function viewFor(ctx, file, ep) {
        var movie = ctx.movie;
        var hash;
        if (movie && movie.id && cardTitle(movie)) {
            hash = ep
                ? Lampa.Utils.hash([ep.season, ep.season > 10 ? ':' : '', ep.episode, cardTitle(movie)].join(''))
                : (ctx.single ? Lampa.Utils.hash(cardTitle(movie)) : Lampa.Utils.hash(cardTitle(movie) + ':' + baseName(file)));
        } else {
            hash = Lampa.Utils.hash('seedpipe:' + ctx.hash + ':' + file.index);
        }
        // Linked to the card only when the file is the card's (an episode, or
        // the one video): extras of a film must not share the film's progress.
        var link = movie && movie.id && Lampa.Timeline.link && (ep || ctx.single)
            ? Lampa.Timeline.link(movie, ep ? ep.season : undefined, ep ? ep.episode : undefined)
            : null;
        var view = Lampa.Timeline.view(hash, link);
        tracked[view.hash] = { hash: ctx.hash, file: file.index, movieKey: movieResumeKey(ctx, ep),
            completionKey: kinoCompletionId((movie && ctx.single && !ep && !isTv(movie)) ? cardLink(cardPage(movie)) : null, ctx.hash, file.index),
            base: server(), torrent: (ctx.single || isTv(movie)) ? kinoTrackTorrent(ctx) : null, path: file.path };
        return view;
    }

    function movieResumeKey(ctx, ep) {
        var movie = ctx.movie;
        if (!movie.id || !ctx.single || ep || isTv(movie)) return null;
        return [server(), movie.source || Lampa.Storage.field('source') || 'tmdb', movie.id].join('|');
    }

    function releaseResume(ctx, item) {
        var key = movieResumeKey(ctx, item.ep);
        var marks = Lampa.Storage.get('seedpipe_movie_positions', []);
        var mark = key && Array.isArray(marks) && marks.filter(function (entry) {
            return entry.key === key && entry.hash !== ctx.hash;
        })[0];
        return mark && mark.time >= 1 && mark.duration > mark.time && mark.time / mark.duration < 0.95 ? mark : null;
    }

    function rememberMoviePosition(target, entry) {
        if (!target.movieKey || !entry.duration) return;
        var marks = Lampa.Storage.get('seedpipe_movie_positions', []);
        if (!Array.isArray(marks)) marks = [];
        marks = marks.filter(function (mark) { return mark.key !== target.movieKey; });
        marks.unshift({ key: target.movieKey, hash: target.hash, time: entry.time, duration: entry.duration });
        Lampa.Storage.set('seedpipe_movie_positions', marks.slice(0, 100));
    }

    /** Set while the plugin itself updates Lampa's timeline: not a position to send. */
    var echoing = false;

    function localUpdate(view) {
        echoing = true;
        try {
            Lampa.Timeline.update(view);
        } finally {
            echoing = false;
        }
    }

    /**
     * Bring the server's resume mark or watched flag into Lampa when it is
     * ahead. An in-progress mark wins over watched: a file stays watched while
     * it is watched again, and that rewatch is where to resume.
     */
    function kinoResumeStartMs(file) {
        var ms = Number(file && file.resume_position_ms);
        return isFinite(ms) ? Math.max(0, ms - (file.resume_estimated === true ? 10000 : 0)) : 0;
    }

    function kinoPlayResumeMs(play, file) {
        var ms = Number(play && play.resume_position_ms);
        if (isFinite(ms) && ms >= 0 && play.resume_position_ms != null) {
            // Old server may still return the exact raw offset-derived estimate.
            return file.resume_estimated === true && ms === Number(file.resume_position_ms) ?
                kinoResumeStartMs(file) : ms;
        }
        return 0;
    }

    function seedTimeline(view, file) {
        if (file.resume_position_ms && file.resume_in_progress) {
            var time = Math.round(kinoResumeStartMs(file) / 1000);
            var duration = Math.round((file.duration_ms || file.resume_duration_ms || 0) / 1000);
            if (time > (view.time || 0) + 5 || file.resume_estimated && Math.round(file.resume_position_ms / 1000) >= (view.time || 0) && time !== view.time) {
                view.time = time;
                if (duration) view.duration = duration;
                if (view.duration) view.percent = Math.min(100, Math.round(time / view.duration * 100));
                localUpdate(view);
            }
            return;
        }
        if (file.watched && !(view.percent > 0)) {
            view.percent = 100;
            if (file.duration_ms) view.duration = Math.round(file.duration_ms / 1000);
            view.time = view.duration || 0;
            localUpdate(view);
        }
    }

    // KinoPult: completed films and exact episodes, on this TV only.
    // A later resume timestamp always wins, so a deliberate rewatch is kept.
    var KINO_COMPLETION_KEY = 'kinopult_completion_v2';
    function kinoCompletionId(link, hash, index) {
        var key = null;
        if (link && link.media === 'movie' && /^[\w-]+$/.test(String(link.id))) {
            var source = String(link.source || 'tmdb').toLowerCase();
            if (/^\d+$/.test(String(link.id)) && (source === 'cub' || source === 'tmdb')) source = 'tmdb';
            key = 'movie:' + source + ':' + link.id;
        } else if (/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/i.test(String(hash)) && /^\d+$/.test(String(index))) {
            key = 'file:' + String(hash).toLowerCase() + ':' + index;
        }
        return key ? server() + '|' + key : null;
    }

    function kinoCompletionMarks() {
        try {
            var marks = JSON.parse(window.localStorage.getItem(KINO_COMPLETION_KEY) || '{}');
            return marks && typeof marks === 'object' && !Array.isArray(marks) ? marks : {};
        } catch (_) { return {}; }
    }

    function kinoSaveComplete(key, stamp) {
        if (!key || !isFinite(stamp) || stamp <= 0) return;
        kinoInvalidateLibrary();
        try {
            var marks = kinoCompletionMarks(), limited = {};
            marks[key] = Math.max(Number(marks[key]) || 0, stamp);
            Object.keys(marks).filter(function (k) {
                return typeof marks[k] === 'number' && isFinite(marks[k]) && marks[k] > 0;
            }).sort(function (a, b) { return marks[b] - marks[a]; }).slice(0, 300)
              .forEach(function (k) { limited[k] = marks[k]; });
            window.localStorage.setItem(KINO_COMPLETION_KEY, JSON.stringify(limited));
        } catch (_) { /* server state still retained */ }
    }

    function kinoResumeStamp(entry) {
        var stamp = entry && entry.resume_at;
        if (typeof stamp === 'number') return stamp > 0 ? (stamp < 1e12 ? stamp * 1000 : stamp) : 0;
        if (typeof stamp === 'string' && /^\d+$/.test(stamp)) return kinoResumeStamp({resume_at: Number(stamp)});
        return Date.parse(stamp || '') || 0;
    }

    function kinoFileStamp(file) {
        var resume = kinoResumeStamp(file);
        // watched_at is independent: marking watched can clear resume_at.
        return file && file.watched && !file.resume_in_progress ?
            Math.max(resume, kinoResumeStamp({resume_at: file.watched_at})) : resume;
    }

    function kinoIsComplete(entry, link, marks) {
        var key = kinoCompletionId(link, entry.info_hash, entry.file_index), stamp = kinoResumeStamp(entry);
        var duration = Number(entry.duration_ms), position = Number(entry.resume_position_ms);
        return entry.resume_finished === true || entry.watched === true || Number(entry.percent) >= 100 ||
            (isFinite(duration) && duration > 0 && position / duration >= 0.95) ||
            (!!key && stamp > 0 && Number(marks[key]) >= stamp);
    }

    // Durable, bounded, device-local state. Only the display metadata and exact
    // file identity needed for resume/history are retained. Never store tokens,
    // magnets, signed streams, subtitles, web query strings or full server paths.
    var KINO_LOCAL_KEY = 'kinopult_local_library_v1';
    var KINO_LOCAL_LIMIT = 300;
    var kinoLocalWriteAt = Object.create(null);

    function kinoLocalTorrent(torrent) {
        if (!torrent || torrent.adult || torrent.persisted === false || torrent.temporary ||
            !/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/i.test(String(torrent.info_hash || ''))) return null;
        var title = plainText(torrent.title || torrent.display_title || torrent.name).slice(0, 300);
        if (!title) return null;
        var result = {info_hash: String(torrent.info_hash).toLowerCase(), title: title, persisted: true};
        var link = cardLink(torrent.description_url);
        if (link && /^[\w-]{1,120}$/.test(String(link.id)) && /^[\w-]{1,40}$/.test(String(link.source))) {
            // Synthetic catalog reference; cardLink parses it locally, never fetches it.
            result.description_url = 'https://catalog.invalid/?card=' + encodeURIComponent(link.id) +
                '&media=' + link.media + '&source=' + encodeURIComponent(link.source);
            result.category = link.media === 'tv' ? 'series' : 'movie';
        } else if (torrent.category === 'series') result.category = 'series';
        var poster = tmdbPoster(torrent.poster_url);
        if (poster && poster.length <= 160) result.poster_url = 'https://image.tmdb.org/t/p/w500' + poster;
        return result;
    }

    function kinoLocalFile(file) {
        if (!file || !/^\d{1,8}$/.test(String(file.index)) || !Array.isArray(file.path) ||
            !file.path.length || typeof baseName(file) !== 'string' ||
            VIDEO.indexOf(extension(baseName(file))) < 0) return null;
        // Only the final season-folder name and filename are needed for episode parsing.
        var path = file.path.slice(-2).map(function (part) {
            return plainText(String(part).split(/[\\/]/).pop()).slice(0, 250);
        });
        if (path.length > 1 && !/(?:[Ss]eason|[Сс]езон|[Ss])[ ._-]*\d{1,2}/.test(path[0])) path = path.slice(-1);
        var stamp = kinoFileStamp(file), ms = Number(file.resume_position_ms), duration = Number(file.duration_ms || file.resume_duration_ms);
        if (!isFinite(ms) || ms < 0 || ms > 864000000) ms = 0;
        if (!isFinite(duration) || duration < 0 || duration > 864000000) duration = 0;
        var reset = file.kinoReset === true;
        var active = !reset && !!file.resume_in_progress && ms > 0 && (!duration || ms / duration < .95);
        var complete = !reset && !active && (file.watched === true || file.resume_finished === true || duration > 0 && ms / duration >= .95);
        if (!active && !complete && !reset) return null;
        return {index: +file.index, path: path, resume_at: stamp, resume_position_ms: ms,
            duration_ms: duration, resume_estimated: active && file.resume_estimated === true, kinoReset: reset, resume_in_progress: active, watched: complete, resume_finished: complete};
    }

    function kinoLocalRead() {
        if (!kinoShelfAllowed() || !server() || !token()) return [];
        try {
            var saved = JSON.parse(window.localStorage.getItem(KINO_LOCAL_KEY) || 'null');
            if (!saved || saved.base !== server() || !Array.isArray(saved.rows)) return [];
            return saved.rows.slice(0, KINO_LOCAL_LIMIT).map(function (row) {
                if (!row) return null;
                var torrent = kinoLocalTorrent(row.torrent), file = kinoLocalFile(row.file);
                return torrent && file ? {torrent: torrent, file: file, local: row.local === true} : null;
            }).filter(Boolean);
        } catch (_) { return []; }
    }

    function kinoLocalMerge(incoming) {
        if (!incoming.length || !kinoShelfAllowed() || !server() || !token()) return;
        var rows = Object.create(null);
        kinoLocalRead().forEach(function (row) { rows[row.torrent.info_hash + ':' + row.file.index] = row; });
        incoming.forEach(function (row) {
            var torrent = kinoLocalTorrent(row.torrent), file = kinoLocalFile(row.file);
            if (!torrent || !file) return;
            var key = torrent.info_hash + ':' + file.index, old = rows[key], local = row.local === true;
            // Remote timestamps are authoritative only when newer. A tie must
            // not erase an exact local rewind or completion.
            if (!old || file.resume_at > old.file.resume_at ||
                file.resume_at === old.file.resume_at && (local || !old.local)) {
                rows[key] = {torrent: torrent, file: file, local: local};
            }
        });
        try {
            var limited = Object.keys(rows).map(function (key) { return rows[key]; }).sort(function (a,b) {
                return b.file.resume_at - a.file.resume_at;
            }).slice(0, KINO_LOCAL_LIMIT);
            window.localStorage.setItem(KINO_LOCAL_KEY, JSON.stringify({base: server(), rows: limited}));
        } catch (_) { /* quota/blocked storage: online playback still works */ }
    }

    function kinoTrackTorrent(ctx) {
        var movie = ctx.movie || {};
        var poster = /^\/[\w-]+\.\w+$/.test(movie.poster_path || '') ?
            'https://image.tmdb.org/t/p/w500' + movie.poster_path : movie.img;
        return kinoLocalTorrent({info_hash: ctx.hash, title: movie.title || movie.name,
            description_url: cardPage(movie), poster_url: poster, adult: movie.adult, temporary: ctx.temporary,
            category: isTv(movie) ? 'series' : 'movie'});
    }

    function kinoRecordPosition(entry, force) {
        var target = entry && entry.target;
        if (!entry.localConfirmed || !target || !target.torrent || !target.path || target.base !== server() || !kinoShelfAllowed()) return;
        var key = target.hash + ':' + target.file, stamp = entry.stamp || Date.now();
        if (!force && stamp - (kinoLocalWriteAt[key] || 0) < 5000) return;
        var time = Number(entry.time), duration = Number(entry.duration);
        if (!isFinite(time) || time <= 0) return;
        var complete = isFinite(duration) && duration > 0 && time / duration >= .95;
        kinoLocalMerge([{torrent: target.torrent, local: true, file: {
            index: target.file, path: target.path, resume_at: stamp, resume_position_ms: Math.round(time * 1000),
            duration_ms: Math.round((duration || 0) * 1000), resume_in_progress: !complete,
            watched: complete, resume_finished: complete
        }}]);
        kinoLocalWriteAt[key] = stamp;
        kinoInvalidateLibrary();
        if (complete) kinoSaveComplete(target.completionKey, stamp);
    }

    function kinoImportResume(torrents, resume) {
        var byHash = Object.create(null);
        torrents.forEach(function (t) { if (t) byHash[t.info_hash] = t; });
        var incoming = [];
        resume.forEach(function (r) {
            if (!r || !byHash[r.info_hash]) return;
            incoming.push({torrent: byHash[r.info_hash], file: {index: r.file_index, path: r.path,
                resume_at: r.resume_at, watched_at: r.watched_at, resume_position_ms: r.resume_position_ms, resume_estimated: r.resume_estimated, duration_ms: r.duration_ms,
                resume_in_progress: !r.resume_finished && !r.watched && !(Number(r.percent) >= 100),
                watched: r.watched || Number(r.percent) >= 100, resume_finished: r.resume_finished}});
        });
        kinoLocalMerge(incoming);
    }

    function kinoImportFiles(torrent, files) {
        // Only watched/progress entries survive validation; never cache an untouched episode list.
        if (!Array.isArray(files)) return;
        kinoLocalMerge(files.map(function (f) { return {torrent: torrent, file: f}; }));
    }

    function kinoLocalSnapshot(remote) {
        var torrents = Object.create(null), resume = Object.create(null), known = Object.create(null);
        if (remote) {
            remote.torrents.forEach(function (t) { if (t) {torrents[t.info_hash] = t; known[t.info_hash] = true;} });
            remote.resume.forEach(function (e) { if (e) resume[e.info_hash + ':' + e.file_index] = e; });
        }
        kinoLocalRead().forEach(function (row) {
            var f = row.file, h = row.torrent.info_hash, key = h + ':' + f.index, online = resume[key];
            if (!torrents[h]) torrents[h] = row.torrent;
            if (online && kinoResumeStamp(online) > f.resume_at) return;
            if (!f.resume_in_progress) { delete resume[key]; return; }
            // A successful live list supersedes imported active rows no longer
            // present on a still-registered torrent. Actual local positions and
            // records for removed releases are retained.
            if (remote && known[h] && !online && !row.local) return;
            resume[key] = {info_hash: h, file_index: f.index, path: f.path, resume_at: f.resume_at,
                resume_position_ms: f.resume_position_ms, duration_ms: f.duration_ms, resume_estimated: f.resume_estimated,
                kinoLocal: true, kinoUnavailable: !!remote && !known[h]};
        });
        return {torrents: Object.keys(torrents).map(function(h){return torrents[h];}),
            resume: Object.keys(resume).map(function(k){return resume[k];}),
            remoteTorrents: remote ? remote.torrents : [], offline: !remote};
    }

    function kinoLocalHistory() {
        var groups = Object.create(null), active = Object.create(null);
        kinoLocalRead().forEach(function (row) {
            var torrent = row.torrent, f = row.file, hash = torrent.info_hash, link = cardLink(torrent.description_url);
            if (f.kinoReset) return;
            var movie = cardOf(torrent), series = isTv(movie) || torrent.category === 'series';
            var ep = series ? frameEpisode({movie: movie}, {file: f, ep: episodeOf(f, true)}) : null;
            if (series && !ep) return;
            var key = kinoCinemaGroup(link, hash), rank = kinoCinemaEpisodeRank(ep);
            if (f.resume_in_progress) { active[key] = Math.max(active[key] || 0, f.resume_at); return; }
            var old = groups[key];
            if (!old || (series ? rank > old.rank || rank === old.rank && f.resume_at > old.stamp : f.resume_at > old.stamp))
                groups[key] = {torrent: torrent, hash: hash, movie: movie, link: link, file: f, ep: ep, rank: rank,
                    watched: true, stamp: f.resume_at, localOnly: true};
        });
        return Object.keys(groups).filter(function(k) {
            return groups[k].ep || !(active[k] > groups[k].stamp);
        }).map(function(k){return groups[k];}).sort(function(a,b){return b.stamp-a.stamp;}).slice(0, 50);
    }

    function kinoLocalOverlay(hash, files) {
        return (files || []).map(function (file) {
            var f = kinoLocalFileFor(hash, file);
            if (!f) return file;
            var copy = {};
            Object.keys(file).forEach(function(k){copy[k] = file[k];});
            ['resume_at','resume_position_ms','duration_ms','resume_in_progress','resume_estimated','watched','resume_finished','kinoReset'].forEach(function(k){copy[k] = f[k];});
            return copy;
        });
    }

    function kinoLocalFileFor(hash, file) {
        var rows = kinoLocalRead();
        for (var i=0; i<rows.length; i++) {
            var row = rows[i], f = row.file;
            if (row.torrent.info_hash === String(hash).toLowerCase() && f.index === Number(file.index) &&
                row.local && f.resume_at >= kinoFileStamp(file)) return f;
        }
        return null;
    }

    var pending = {};
    var lastSent = {};
    var resumeBusy = {};
    var flushNeeded = {};
    var sealedPlayback = {};
    var manualProgress = {};

    function kinoManualProgress(target, file, watched, done, failed) {
        if (!target || !file || target.base !== server()) return;
        var scope = {base: server(), auth: token()};
        var stamp = Date.now(), hash = target.hash, index = Number(target.file);
        var matching = Object.keys(tracked).filter(function (key) {
            var other = tracked[key];
            return other.base === target.base && other.hash === hash && Number(other.file) === index;
        });
        var path = '/api/v1/torrents/' + hash + '/files/' + index;
        var action = {run: function () {
            if (action.running || matching.some(function (key) { return !!resumeBusy[key]; })) return;
            action.running = true;
            function clear() {
                matching.forEach(function (key) { if (manualProgress[key] === action) delete manualProgress[key]; });
            }
            if (server() !== scope.base || token() !== scope.auth) { clear(); return; }
            api(watched ? 'PUT' : 'DELETE', path + (watched ? '/watched' : '/resume'), undefined,
                function () { clear(); if (server() === scope.base && token() === scope.auth && done) done(); },
                function (problem) { clear(); if (server() === scope.base && token() === scope.auth && failed) failed(problem); }, 10000);
        }};
        matching.forEach(function (key) {
            // A stale end or close event is not a new playback; ready unseals.
            delete pending[key];
            delete flushNeeded[key];
            sealedPlayback[key] = true;
            manualProgress[key] = action;
        });
        // A reset tombstone prevents an older server mark from resurrecting
        // offline. A genuinely newer observed mark or new playback still wins.
        var copy = {index: index, path: file.path, resume_at: stamp, resume_position_ms: watched ? Number(file.duration_ms || file.resume_duration_ms) || 0 : 0,
            duration_ms: file.duration_ms || file.resume_duration_ms, resume_in_progress: false, watched: watched, resume_finished: watched, kinoReset: !watched};
        var torrent = target.torrent;
        if (torrent) kinoLocalMerge([{torrent: torrent, file: copy, local: true}]);
        if (watched) kinoSaveComplete(target.completionKey, stamp);
        else {
            try {
                var marks = kinoCompletionMarks();
                delete marks[target.completionKey];
                window.localStorage.setItem(KINO_COMPLETION_KEY, JSON.stringify(marks));
                if (target.movieKey) {
                    var old = Lampa.Storage.get('seedpipe_movie_positions', []);
                    if (Array.isArray(old)) Lampa.Storage.set('seedpipe_movie_positions', old.filter(function (one) { return one.key !== target.movieKey; }));
                }
            } catch (_) {}
        }
        kinoInvalidateLibrary();
        var cacheKey = hash + ':' + index;
        delete kinoLocalWriteAt[cacheKey];
        action.run();
    }

    function sendResume(timelineHash) {
        if (manualProgress[timelineHash]) return;
        var entry = pending[timelineHash];
        if (entry) kinoRecordPosition(entry, true);
        if (resumeBusy[timelineHash]) { flushNeeded[timelineHash] = true; return; }
        if (!entry) return;
        var target = entry.target;
        if (target.base && target.base !== server()) { delete pending[timelineHash]; return; }
        delete pending[timelineHash];
        delete flushNeeded[timelineHash];
        resumeBusy[timelineHash] = true;
        lastSent[timelineHash] = Date.now();
        var body = { position_ms: Math.max(0, Math.round(entry.time * 1000)) };
        if (entry.duration > 0) body.duration_ms = Math.round(entry.duration * 1000);
        var done = function (ok) {
            delete resumeBusy[timelineHash];
            if (manualProgress[timelineHash]) { manualProgress[timelineHash].run(); return; }
            if (target.base && target.base !== server()) return;
            if (ok) {
                kinoInvalidateLibrary();
                rememberMoviePosition(target, entry);
                if (isFinite(entry.duration) && entry.duration > 0 && isFinite(entry.time) && entry.time / entry.duration >= 0.95) {
                    kinoSaveComplete(target.completionKey, entry.stamp || Date.now());
                }
            }
            // The final mark is serialized behind any in-flight periodic mark.
            // On failure, retain only the newest state; retry on a future event.
            if (!ok && !pending[timelineHash]) {
                pending[timelineHash] = entry;
                delete flushNeeded[timelineHash];
                if (entry.final && !entry.retried) {
                    entry.retried = true;
                    setTimeout(function () {
                        if (pending[timelineHash] === entry) sendResume(timelineHash);
                    }, 2000);
                }
                return;
            }
            if (pending[timelineHash] && (flushNeeded[timelineHash] || pending[timelineHash].final ||
                    Date.now() - (lastSent[timelineHash] || 0) >= RESUME_EVERY_MS)) sendResume(timelineHash);
        };
        api('PUT', '/api/v1/torrents/' + target.hash + '/files/' + target.file + '/resume', body,
            function () { done(true); }, function () { done(false); });
    }

    function kinoFinishPlayback(data, video) {
        var hash = data && data.timeline && data.timeline.hash;
        var target = hash && tracked[hash];
        if (!target || target.hash !== data.torrent_hash || Number(target.file) !== Number(data.seedpipe_file_index) ||
            !video || !isFinite(video.duration) || video.duration <= 1 || !isFinite(video.currentTime) ||
            video.currentTime < video.duration - 2 || !video.ended) return false;
        if (sealedPlayback[hash]) return false;
        sealedPlayback[hash] = true;
        pending[hash] = {time: video.duration, duration: video.duration, target: target, final: true, localConfirmed: true, stamp: Date.now()};
        sendResume(hash);
        return true;
    }

    function followTimeline() {
        Lampa.Timeline.listener.follow('update', function (e) {
            var hash = e.data && e.data.hash;
            if (echoing || !tracked[hash] || !e.data.road || sealedPlayback[hash]) return;
            var current = Lampa.Player && Lampa.Player.playdata && Lampa.Player.playdata();
            var target = tracked[hash];
            var exact = current && current.torrent_hash === target.hash && Number(current.seedpipe_file_index) === Number(target.file);
            pending[hash] = {
                localConfirmed: !!exact,
                time: e.data.road.time || 0,
                duration: e.data.road.duration || 0,
                target: tracked[hash],
                stamp: Date.now()
            };
            kinoRecordPosition(pending[hash], false);
            if (Date.now() - (lastSent[hash] || 0) >= RESUME_EVERY_MS) sendResume(hash);
        });
        var flush = function () {
            for (var hash in pending) if (pending.hasOwnProperty(hash)) sendResume(hash);
        };
        var player = Lampa.Player, media = null, ended = null;
        var detach = function () {
            if (media && ended) media.removeEventListener('ended', ended);
            media = ended = null;
        };
        player.listener.follow('start', detach);
        player.listener.follow('destroy', function () { flush(); detach(); });
        player.listener.follow('external', function () { setTimeout(flush, 1000); });
        player.listener.follow('ready', function (data) {
            detach();
            var hash = data && data.timeline && data.timeline.hash, target = hash && tracked[hash];
            if (!target || target.hash !== data.torrent_hash || Number(target.file) !== Number(data.seedpipe_file_index)) return;
            delete sealedPlayback[hash];
            var root = player.render && player.render(), video = root && root.find('video')[0];
            if (!video || !video.addEventListener) return;
            media = video;
            ended = function () {
                // No guessing from a close event: the real source must match.
                var current = player.playdata && player.playdata();
                if (current && current.torrent_hash === data.torrent_hash &&
                    Number(current.seedpipe_file_index) === Number(data.seedpipe_file_index) &&
                    kinoDiagVideo(data) === video) kinoFinishPlayback(data, video);
            };
            video.addEventListener('ended', ended);
        });
    }

    // ------------------------------------------------------------- playback

    /** The torrent list's "mark as watched" callback for the start it precedes. */
    var openedCallback = null;
    var session = null;
    /** The session an intercepted start just opened, for Lampa.Torrent.back that follows. */
    var justStarted = null;

    function closeSession() {
        if (session) {
            stopAutoWarm(session);
            stopEpisodeFrames(session);
            session.cancelled = true;
            (session.items || []).forEach(function (item) { cancelWarm(item.kinoWarm); item.kinoWarm = null; });
        }
        session = null;
    }

    /** `url` without the Lampa account's email, which Lampa's TMDB proxy adds to every image address. */
    function withoutEmail(url) {
        var parts = url.split('?');
        if (parts.length < 2) return url;
        var kept = parts.slice(1).join('?').split('&').filter(function (pair) { return !/^email(=|$)/i.test(pair); });
        return parts[0] + (kept.length ? '?' + kept.join('&') : '');
    }

    /**
     * The TMDB path of a poster address on TMDB or a mirror of it, or undefined. A card with
     * it gets its image the way Lampa's own cards do: through Lampa's TMDB proxy setting and
     * mirrors, so it shows where TMDB is blocked.
     */
    function tmdbPoster(url) {
        var path = /^https?:\/\/[^?#]+\/t\/p\/(?:w\d+|original)(\/[\w-]+\.\w+)(?:[?#]|$)/.exec(url || '');
        return path ? path[1] : undefined;
    }

    /** Register `link` with seedpipe, waiting while a magnet resolves. */
    /** An add request for `link`, with what the Lampa card says about it. */
    function addBody(link, movie) {
        movie = movie || {};
        var body = { link: link };
        var title = movie.title || movie.name;
        if (title) body.title = String(title).slice(0, 500);
        var original = movie.original_title || movie.original_name;
        if (original) body.original_title = String(original).slice(0, 500);
        if (movie.img && /^https?:\/\//.test(movie.img) && movie.img.length < 2000) body.poster_url = withoutEmail(movie.img);
        if (movie.id) body.category = isTv(movie) ? 'series' : 'movie';
        var page = cardPage(movie);
        if (page) body.description_url = page;
        return body;
    }

    function register(ctx, link, done) {
        var body = addBody(link, ctx.movie);
        if (ctx.temporary) body.temporary = true;
        var started = Date.now();
        var attempt = function () {
            if (ctx.cancelled) return;
            api('POST', '/api/v1/torrents', body, function (json) {
                if (!ctx.cancelled) done(json.info_hash);
            }, function (problem) {
                if (ctx.cancelled) return;
                // A magnet still resolving: its add job, to cancel if the user leaves.
                if (problem.status === 503 && /^\/api\/v1\/adds\//.test(problem.location)) ctx.addJob = problem.location;
                if (problem.status === 503 && Date.now() - started < RESOLVE_LIMIT_MS) {
                    var waited = Math.round((Date.now() - started) / 1000);
                    Lampa.Modal.update($('<div class="broadcast__text"></div>').text(t('seedpipe_resolving') + ' ' + waited + ' ' + t('seedpipe_seconds')));
                    setTimeout(attempt, Math.max(1, problem.retryAfter || 3) * 1000);
                    return;
                }
                cancelAdd(ctx);
                fail(ctx, problem);
            }, 60000);
        };
        attempt();
    }

    /** Stop the server fetching a magnet's metadata the user no longer waits for. */
    function cancelAdd(ctx) {
        if (ctx.addJob && !ctx.hash) api('DELETE', ctx.addJob, undefined);
        ctx.addJob = null;
    }

    function fail(ctx, problem) {
        if (ctx.cancelled) return;
        Lampa.Modal.update(Lampa.Template.get('error', { title: escapeHtml(t('title_error')), text: escapeHtml(explain(problem)) }));
    }

    function loadingModal(ctx) {
        // A file list left behind the player (it returns there) gives way.
        if ($('.modal').length) Lampa.Modal.close();
        Lampa.Modal.open({
            title: '',
            html: Lampa.Template.get('modal_loading'),
            size: 'large',
            mask: true,
            onBack: function () {
                ctx.cancelled = true;
                stopAutoWarm(ctx);
                stopEpisodeFrames(ctx);
                cancelAdd(ctx);
                Lampa.Modal.close();
                if (typeof ctx.back === 'function') ctx.back();
                else Lampa.Controller.toggle(ctx.back || 'content');
            }
        });
    }

    /**
     * Play `link` (a magnet, info hash or .torrent URL) for the Lampa card
     * `movie`: register it, list its videos, then play the chosen one.
     */
    function play(link, movie, back, opened, prepare) {
        if (!link) {
            Lampa.Noty.show(t('seedpipe_no_link'));
            return null;
        }
        closeSession();
        var ctx = { movie: movie || {}, back: back, opened: opened || null, cancelled: false, prepare: !!prepare, temporary: !keeping(), link: link };
        session = ctx;
        loadingModal(ctx);
        register(ctx, link, function (hash) {
            ctx.hash = hash;
            showFiles(ctx);
        });
        return ctx;
    }

    /** Open a torrent seedpipe already has, by info hash. */
    function openRegistered(hash, movie, fileIndex, back, direct) {
        closeSession();
        var ctx = { movie: movie || {}, hash: hash, back: back, cancelled: false, focusFile: fileIndex, direct: direct || null };
        session = ctx;
        loadingModal(ctx);
        showFiles(ctx);
    }

    function showFiles(ctx) {
        api('GET', '/api/v1/torrents/' + ctx.hash + '/files', undefined, function (files) {
            if (ctx.cancelled) return;
            var serial = !!(ctx.movie.original_name || ctx.movie.number_of_seasons);
            var videos = (files || []).filter(function (f) {
                return VIDEO.indexOf(extension(baseName(f))) >= 0;
            });
            videos.sort(function (a, b) {
                var ka = naturalKey(a.path.join('/'));
                var kb = naturalKey(b.path.join('/'));
                return ka < kb ? -1 : ka > kb ? 1 : 0;
            });
            if (!videos.length) {
                Lampa.Modal.update(Lampa.Template.get('error', { title: escapeHtml(t('title_error')), text: escapeHtml(t('seedpipe_no_video')) }));
                return;
            }
            ctx.single = videos.length === 1;
            ctx.files = files;
            var items = videos.map(function (file) {
                var ep = episodeOf(file, serial || videos.length > 1);
                var view = viewFor(ctx, file, ep);
                var local = kinoLocalFileFor(ctx.hash, file);
                if (local) {
                    file.resume_position_ms = local.resume_position_ms;
                    file.resume_estimated = local.resume_estimated === true;
                    file.kinoReset = local.kinoReset === true;
                    file.resume_in_progress = local.resume_in_progress;
                    file.resume_finished = local.resume_finished;
                    file.watched = local.watched;
                    file.resume_at = local.resume_at;
                    file.duration_ms = local.duration_ms || file.duration_ms;
                    view.time = kinoResumeStartMs(local) / 1000;
                    view.duration = (file.duration_ms || 0) / 1000;
                    view.percent = local.watched ? 100 : view.duration ? Math.min(100, Math.round(100 * view.time / view.duration)) : 0;
                    localUpdate(view);
                    file.kinoLocalPosition = true;
                } else seedTimeline(view, file);
                return { file: file, ep: ep, view: view, title: ep ? ep.episode + ' / ' + prettyName(file) : prettyName(file) };
            });
            ctx.items = items;
            // Direct playback only follows the explicit card button. If the file
            // changed meanwhile, show the list instead of guessing a replacement.
            var direct = ctx.direct;
            var selected = direct && ctx.items.filter(function (item) {
                return String(item.file.index) === String(direct.index) &&
                    (direct.next ? !item.file.watched && !item.file.resume_finished && !item.file.resume_in_progress && item.view.percent < 100 :
                        item.file.resume_in_progress && Number(item.file.resume_position_ms) > 0);
            })[0];
            ctx.direct = null;
            renderList(ctx, {skipWarm: !!selected});
            if (selected && selected.prepareLabel) playItem(ctx, selected, null, direct);
            else if (direct) Lampa.Noty.show('Позиция изменилась. Выбери серию из списка.');
        }, function (problem) { fail(ctx, problem); });
    }

    // Local TV trial: place a manual resume action before the file rows.
    function resumeShortcutItem(ctx) {
        if (ctx.prepare || ctx.items.length < 2) return null;
        var i, item;
        for (i = 0; i < ctx.items.length; i++) {
            item = ctx.items[i];
            if (ctx.focusFile !== undefined && String(item.file.index) === String(ctx.focusFile)
                && (item.file.resume_in_progress || item.view.percent < 100)) return item;
        }
        var saved = ctx.items.filter(function (it) {
            return it.file.resume_in_progress && it.file.resume_position_ms > 0;
        }).sort(function (a, b) { return resumeTime(b.file) - resumeTime(a.file); });
        if (saved.length) return saved[0];
        for (i = 0; i < ctx.items.length; i++) {
            item = ctx.items[i];
            if (item.view.percent > 0 && item.view.percent < 100) return item;
        }
        return null;
    }
    function stopAutoWarm(ctx) {
        var w = ctx.autoWarm;
        if (!w) return;
        ctx.autoWarm = null;
        w.stopped = true;
        clearTimeout(w.start);
        clearTimeout(w.poll);
        clearTimeout(w.end);
        if (w.path) cancelWarm(w);
        w.label.text('');
    }
    function startAutoWarm(ctx, item, label) {
        var file = item.file, seconds = prebufferSeconds(), offset = file.resume_offset;
        if (file.kinoLocalPosition && file.duration_ms > 0 && file.bytes > 0) offset = Math.min(file.bytes - 1, Math.floor(file.bytes * kinoResumeStartMs(file) / file.duration_ms));
        if (ctx.cancelled || ctx.starting || ctx.autoWarmTried || !seconds || !file.resume_in_progress ||
            !file.resume_position_ms || typeof offset !== 'number' || !isFinite(offset) || offset < 0 || offset >= file.bytes) return;
        ctx.autoWarmTried = true;
        var w = {label: label, base: server(), auth: token()};
        ctx.autoWarm = w;
        var path = '/api/v1/torrents/' + ctx.hash + '/files/' + file.index + '/prebuffer';
        function stop() { if (!w.stopped) stopAutoWarm(ctx); }
        function show(state) {
            if (w.stopped || ctx.cancelled) return;
            label.text(state.ready ? 'Готово к старту' : 'Предзагрузка: ' + Math.max(0, Math.min(100, Math.round(state.percent || 0))) + '%');
            if (!state.ready) w.poll = setTimeout(function () { if (!w.stopped && w.base === server() && w.auth === token()) api('GET', w.path, undefined, show, stop, 5000); else stop(); }, 1200);
        }
        w.start = setTimeout(function () {
            if (w.stopped || ctx.cancelled || ctx.starting) return stop();
            label.text('Готовлю серию…');
            w.end = setTimeout(stop, 20000);
            postTimed(path, {start_ms: kinoResumeStartMs(file), start_bytes: Math.floor(offset), seconds: seconds === 'auto' ? 8 : Math.min(8, seconds), new_session: true}, function (state) {
                if (!state || !state.session_id || state.shared !== false) return stop();
                var own = path + '/' + encodeURIComponent(state.session_id);
                if (w.stopped || ctx.cancelled) { cancelWarm({path: own, base: w.base, auth: w.auth}); return; }
                w.path = own;
                show(state);
            }, stop, 5000);
        }, 350);
    }
    function stopEpisodeFrames(ctx) {
        if (ctx.frameObserver) ctx.frameObserver.disconnect();
        ctx.frameObserver = null;
        ctx.frameGeneration = (ctx.frameGeneration || 0) + 1;
    }

    function frameEpisode(ctx, item) {
        if (!item.ep || item.ep.episode < 1) return null;
        var path = item.file.path;
        var explicit = /[Ss]\d{1,2}[ ._-]*[Ee]\d{1,4}|(?:^|[^\d])\d{1,2}[xX]\d{1,3}(?:[^\d]|$)/.test(baseName(item.file));
        var folder = path.length > 1 ? path[path.length - 2] : '';
        var seasonFolder = /(?:[Ss]eason|[Сс]езон|[Ss])[ ._-]*\d{1,2}/.test(folder);
        return explicit || seasonFolder || Number(ctx.movie.number_of_seasons) === 1 ? item.ep : null;
    }

    // Same season/episode metadata as Lampa's native torrent list. Fetch no video for frames.
    function loadEpisodeFrames(ctx, targets) {
        var movie = ctx.movie;
        if (!isTv(movie) || !movie.id || !Lampa.Api || typeof Lampa.Api.seasons !== 'function') return;
        var generation = ctx.frameGeneration;
        var grouped = Object.create(null);
        var seasons = [];
        targets.forEach(function (target) {
            var ep = frameEpisode(ctx, target.item);
            if (!ep) return;
            if (!grouped[ep.season]) {
                grouped[ep.season] = [];
                seasons.push(ep.season);
            }
            grouped[ep.season].push({ep: ep, target: target});
        });
        if (!seasons.length) return;

        var paint = function (image) {
            image.src = image.seedpipeFrameUrl;
        };
        var observer = window.IntersectionObserver ? new window.IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (!entry.isIntersecting) return;
                observer.unobserve(entry.target);
                if (!ctx.cancelled && generation === ctx.frameGeneration) paint(entry.target);
            });
        }, {rootMargin: '120px'}) : null;
        ctx.frameObserver = observer;

        try {
            Lampa.Api.seasons(movie, seasons, function (data) {
                if (ctx.cancelled || generation !== ctx.frameGeneration || !data) return;
                seasons.forEach(function (season) {
                    var episodes = data[season] && data[season].episodes;
                    if (!Array.isArray(episodes)) return;
                    var byEpisode = Object.create(null);
                    episodes.forEach(function (entry) {
                        if (entry && (entry.season_number == null || Number(entry.season_number) === season))
                            byEpisode[entry.episode_number] = entry;
                    });
                    grouped[season].forEach(function (binding) {
                        var ep = byEpisode[binding.ep.episode];
                        var target = binding.target;
                        var entry = ep && (ep.still_path && typeof Lampa.Api.img === 'function' ?
                            Lampa.Api.img(ep.still_path, 'w300') : ep.img);
                        if (typeof entry !== 'string' || !/^(https?:)?\/\//i.test(entry) || !target.title.length) return;
                        var image = document.createElement('img');
                        image.className = 'seedpipe-episode-frame';
                        image.alt = '';
                        image.style.cssText = 'display:inline-block;width:5.6em;height:3.15em;object-fit:cover;border-radius:.25em;margin-right:.65em;vertical-align:middle;background:rgba(31,74,52,.25)';
                        image.onerror = function () { if (this.parentNode) this.parentNode.removeChild(this); };
                        image.seedpipeFrameUrl = entry;
                        target.title.prepend(image);
                        if (observer) observer.observe(image);
                        else if ('loading' in image) { image.loading = 'lazy'; paint(image); }
                        else if (target.order < 8) paint(image);
                        else target.row.on('hover:focus', function () { if (!image.getAttribute('src')) paint(image); });
                    });
                });
            });
        } catch (error) { /* Unsupported catalog: leave the playable file list alone. */ }
    }

    function resumeTime(file) {
        var stamp = file.resume_at;
        return typeof stamp === 'number' ? stamp : Date.parse(stamp || '') || 0;
    }

    function timeLabel(ms) {
        var seconds = Math.max(0, Math.floor(Number(ms) / 1000) || 0);
        var mm = ('0' + (Math.floor(seconds / 60) % 60)).slice(-2);
        var ss = ('0' + (seconds % 60)).slice(-2);
        return (seconds >= 3600 ? Math.floor(seconds / 3600) + ':' : '') + mm + ':' + ss;
    }

    function seasonGroups(ctx) {
        var groups = Object.create(null);
        var seasons = [];
        if (!isTv(ctx.movie) || ctx.items.length < 2) return null;
        ctx.items.forEach(function (item) {
            var ep = frameEpisode(ctx, item);
            var key = ep ? String(ep.season) : 'other';
            if (!groups[key]) { groups[key] = []; if (ep) seasons.push(ep.season); }
            groups[key].push(item);
        });
        if (!seasons.length || seasons.length < 2 && !groups.other) return null;
        seasons.sort(function (a, b) { return a-b; });
        return {groups: groups, seasons: seasons};
    }

    function seasonPicker(ctx, current, groups) {
        var items = groups.seasons.map(function (season) {
            return {key: String(season), title: 'Сезон ' + season + ' · ' + groups.groups[season].length + ' серий'};
        });
        if (groups.groups.other) items.push({key: 'other', title: 'Другие файлы'});
        items.push({key: 'all', title: 'Все файлы'});
        items.forEach(function (item) { item.selected = item.key === current; });
        Lampa.Select.show({
            title: 'Выбрать сезон', items: items,
            onBack: function () { Lampa.Controller.toggle('modal'); },
            onSelect: function (item) {
                if (ctx.cancelled) return;
                ctx.seasonKey = item.key;
                Lampa.Controller.toggle('modal');
                renderList(ctx, {seasonFocus: true, skipWarm: true});
            }
        });
    }

    function renderList(ctx, opts) {
        opts = opts || {};
        stopEpisodeFrames(ctx);
        var html = $('<div class="torrent-files seedpipe-tv-files"></div>');
        html.append($('<style></style>').text('.seedpipe-tv-files .seedpipe-status:empty{display:none!important}'));
        var frameTargets = [];
        var focus = null;
        var resumeItem = resumeShortcutItem(ctx);
        var actualFocus = ctx.items.filter(function (item) { return String(item.file.index) === String(ctx.focusFile); })[0];
        var currentItem = actualFocus || resumeItem;
        var group = seasonGroups(ctx);
        var rows = ctx.items;
        var seasonButton;
        if (group) {
            if (ctx.seasonKey == null) {
                var currentEpisode = currentItem && frameEpisode(ctx, currentItem);
                ctx.seasonKey = currentEpisode ? String(currentEpisode.season) : currentItem && group.groups.other ? 'other' : String(group.seasons[0]);
            }
            if (ctx.seasonKey !== 'all' && group.groups[ctx.seasonKey]) rows = group.groups[ctx.seasonKey];
            var label = ctx.seasonKey === 'all' ? 'Все файлы' : ctx.seasonKey === 'other' ? 'Другие файлы' : 'Сезон ' + ctx.seasonKey;
            seasonButton = Lampa.Template.get('torrent_file', {title: escapeHtml(label + ' · Сменить сезон'), exe: '', size: ''});
            seasonButton.find('.exe,.torrent-file__size').remove();
            seasonButton.on('hover:enter', function () { seasonPicker(ctx, ctx.seasonKey, group); });
        }
        var resumeLabel;
        if (resumeItem) {
            var seconds = Math.max(0, Math.floor((resumeItem.file.resume_position_ms || 0) / 1000) || Math.floor(resumeItem.view.time || 0));
            var stamp = seconds ? ' · ' + [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
                .map(function (part) { return ('0' + part).slice(-2); }).join(':') : '';
            var episode = resumeItem.ep ? 'S' + resumeItem.ep.season + 'E' + resumeItem.ep.episode + ' · ' : '';
            var shortcut = Lampa.Template.get('torrent_file', {
                title: escapeHtml('▶ Продолжить: ' + episode + resumeItem.title + stamp),
                exe: '', size: ''
            });
            shortcut.find('.exe').remove();
            resumeLabel = shortcut.find('.torrent-file__size').addClass('seedpipe-status');
            frameTargets.push({item: resumeItem, title: shortcut.find('.torrent-file__title'), row: shortcut, order: 0});
            shortcut.on('hover:enter', function () { playItem(ctx, resumeItem); });
            html.append(shortcut);
            focus = shortcut;
        }
        if (seasonButton) html.append(seasonButton);
        rows.forEach(function (item, i) {
            var status = '';
            if (currentItem === item) status = ' · Текущая серия';
            else if (item.file.watched || item.file.resume_finished || item.view.percent >= 100) status = ' · Просмотрено';
            var row = Lampa.Template.get('torrent_file', {
                title: escapeHtml(item.title + (isTv(ctx.movie) ? status : '')),
                exe: escapeHtml(extension(baseName(item.file))),
                size: escapeHtml(Lampa.Utils.bytesToSize(item.file.bytes))
            });
            row.append(Lampa.Timeline.render(item.view));
            item.prepareLabel = $('<div class="torrent-file__size seedpipe-status"></div>');
            row.append(item.prepareLabel);
            frameTargets.push({item: item, title: row.find('.torrent-file__title'), row: row, order: i + 1});
            row.on('hover:enter', function () {
                if (ctx.prepare) {
                    ctx.prepare = false;
                    Lampa.Modal.title(plainText(ctx.movie.title || ctx.movie.name || t('title_files')));
                    prepareItem(ctx, item);
                } else {
                    playItem(ctx, item);
                }
            }).on('hover:long', function () {
                fileMenu(ctx, item);
            });
            html.append(row);
            // The file to go on with (a continue-watching poster's), else the
            // first one with progress, is focused but not played.
            if (!resumeItem && (ctx.focusFile !== undefined ? String(item.file.index) === String(ctx.focusFile) : !focus && item.view.percent > 0 && item.view.percent < 100)) {
                focus = row;
            }
        });
        Lampa.Modal.title(ctx.prepare ? t('seedpipe_prepare') : plainText(ctx.movie.title || ctx.movie.name || t('title_files')));
        Lampa.Modal.update(html);
        if (opts.seasonFocus && seasonButton) focus = seasonButton;
        if (focus) Lampa.Controller.collectionFocus(focus, Lampa.Modal.scroll().render());
        if (!opts.skipWarm && resumeItem && resumeLabel) startAutoWarm(ctx, resumeItem, resumeLabel);
        loadEpisodeFrames(ctx, frameTargets);
    }

    function fileMenu(ctx, item) {
        var enabled = Lampa.Controller.enabled().name;
        var mark = releaseResume(ctx, item);
        var menu = [
            { title: t('seedpipe_details'), details: true },
            { title: t('seedpipe_prepare'), prepare: true },
            { title: t('seedpipe_mark_watched'), watched: true },
            { title: t('seedpipe_mark_unwatched'), reset: true }
        ];
        if (mark) menu.unshift({ title: t('seedpipe_resume_release'), resumeRelease: true });
        if (Lampa.Platform.is('android')) menu.push({ title: t('player_lauch') + ' - Android', player: 'android' });
        if (Lampa.Platform.is('webos')) menu.push({ title: t('player_lauch') + ' - WebOS', player: 'webos' });
        menu.push({ title: t('player_lauch') + ' - Lampa', player: 'lampa' });
        Lampa.Select.show({
            title: t('title_action'),
            items: menu,
            onBack: function () { Lampa.Controller.toggle(enabled); },
            onSelect: function (choice) {
                var path = '/api/v1/torrents/' + ctx.hash + '/files/' + item.file.index;
                var view = item.view;
                if (choice.watched || choice.reset) {
                    var target = tracked[view.hash];
                    if (!target || manualProgress[view.hash]) return;
                    var watched = !!choice.watched;
                    view.percent = watched ? 100 : 0;
                    view.time = watched ? view.duration || 0 : 0;
                    item.file.resume_position_ms = view.time * 1000;
                    item.file.resume_offset = 0;
                    item.file.resume_estimated = false;
                    item.file.resume_in_progress = false;
                    item.file.resume_finished = watched;
                    item.file.watched = watched;
                    item.file.kinoLocalPosition = true;
                    item.file.kinoReset = !watched;
                    item.file.resume_at = Date.now();
                    localUpdate(view);
                    kinoManualProgress(target, item.file, watched, function () {
                        Lampa.Noty.show(watched ? 'Отмечено просмотренным' : 'Позиция просмотра очищена');
                    }, function () { Lampa.Noty.show('Отметка сохранена в Lampa. Seedpipe пока недоступен.'); });
                }
                Lampa.Controller.toggle(enabled);
                if (choice.resumeRelease) confirmReleaseResume(ctx, item, mark, enabled);
                if (choice.details) mediaDetails(ctx, item, enabled);
                if (choice.prepare) {
                    ctx.prepare = false;
                    Lampa.Modal.title(plainText(ctx.movie.title || ctx.movie.name || t('title_files')));
                    prepareItem(ctx, item);
                }
                if (choice.player) {
                    Lampa.Player.runas(choice.player);
                    playItem(ctx, item);
                }
            }
        });
    }

    function confirmReleaseResume(ctx, item, mark, controller) {
        var path = '/api/v1/torrents/' + ctx.hash + '/files/' + item.file.index + '/info';
        var offer = function (info) {
            if (ctx.cancelled) return;
            var duration = (info && info.duration_ms || item.file.duration_ms || item.file.resume_duration_ms || 0) / 1000;
            if (duration && (Math.abs(duration - mark.duration) > 30 || mark.time >= duration)) {
                Lampa.Noty.show(t('seedpipe_duration_differs'));
                return;
            }
            var time = Math.floor(mark.time);
            var stamp = [Math.floor(time / 3600), Math.floor(time / 60) % 60, time % 60]
                .map(function (part) { return ('0' + part).slice(-2); }).join(':');
            Lampa.Select.show({
                title: t('seedpipe_same_cut'),
                items: [{ title: t('seedpipe_resume_release') + ' ' + stamp }],
                onBack: function () { Lampa.Controller.toggle(controller); },
                onSelect: function () {
                    Lampa.Controller.toggle(controller);
                    playItem(ctx, item, { time: mark.time, duration: duration || mark.duration });
                }
            });
        };
        api('GET', path, undefined, offer, function () { offer(null); });
    }

    function showMediaDetails(item, info, controller) {
        var labels = { video: 'seedpipe_details_video', audio: 'seedpipe_details_audio', subtitle: 'seedpipe_details_subtitle' };
        var rows = [];
        if (info && info.container) rows.push({ title: escapeHtml(info.container) });
        (info && info.tracks || []).forEach(function (track) {
            if (!Object.prototype.hasOwnProperty.call(labels, track.kind)) return;
            var dimensions = track.width && track.height ? track.width + '×' + track.height : '';
            var details = [track.codec, track.language, track.name, dimensions, track.hdr_transfer].filter(Boolean).join(' · ');
            rows.push({ title: escapeHtml(t(labels[track.kind]) + (details ? ' · ' + details : '')) });
        });
        if (!info || !info.tracks || !info.tracks.length) rows.push({ title: t('seedpipe_details_missing') });
        (item.file.subtitles || []).forEach(function (sub) {
            rows.push({ title: escapeHtml(t('seedpipe_details_sidecar') + ' · ' + (sub.label || sub.lang || '')) });
        });
        var back = function () { Lampa.Controller.toggle(controller); };
        Lampa.Select.show({ title: t('seedpipe_details'), items: rows, onBack: back, onSelect: back });
    }

    function mediaDetails(ctx, item, controller) {
        var path = '/api/v1/torrents/' + ctx.hash + '/files/' + item.file.index;
        var stopped = false;
        var probe = null;
        var timer = null;
        var deadline = Date.now() + 8000;
        var finish = function (info, display) {
            if (stopped) return;
            stopped = true;
            clearTimeout(timer);
            if (probe) api('DELETE', probe, undefined);
            Lampa.Loading.stop();
            if (display && !ctx.cancelled) showMediaDetails(item, info, controller);
        };
        var read = function () {
            if (stopped) return;
            if (ctx.cancelled) return finish(null, false);
            api('GET', path + '/info', undefined, function (info) {
                if (stopped) return;
                var ext = extension(baseName(item.file));
                if (info.tracks || (ext !== 'mkv' && ext !== 'webm') || Date.now() >= deadline) {
                    return finish(info, true);
                }
                if (probe) {
                    timer = setTimeout(read, 500);
                    return;
                }
                api('POST', path + '/prebuffer', { start_bytes: 0, seconds: 1, new_session: true }, function (state) {
                    var sessionPath = path + '/prebuffer/' + state.session_id;
                    if (stopped) {
                        api('DELETE', sessionPath, undefined);
                        return;
                    }
                    probe = sessionPath;
                    timer = setTimeout(read, 500);
                }, function () { finish(info, true); }, 5000);
            }, function () { finish(null, true); }, 5000);
        };
        Lampa.Loading.start(function () {
            finish(null, false);
            Lampa.Controller.toggle(controller);
        });
        read();
    }

    function warmPath(ctx, item) {
        return '/api/v1/torrents/' + ctx.hash + '/files/' + item.file.index + '/prebuffer';
    }

    function kinoStartAt(ctx, item, resume, direct) {
        var file = item.file, view = item.view;
        var duration = Number(resume ? resume.duration : (file.duration_ms || file.resume_duration_ms || 0) / 1000 || view.duration);
        var time = resume ? Number(resume.time) :
            direct && direct.next ? 0 : file.kinoReset ? 0 :
            (direct || file.kinoLocalPosition) ? kinoResumeStartMs(file) / 1000 : Number(view.time);
        if (!resume && !direct && !file.kinoLocalPosition && !file.kinoReset) {
            if (view.percent >= 95 || releaseResume(ctx, item)) return null;
            if (!(time > 0)) time = 0;
            if (Math.abs(time - (file.resume_in_progress ? kinoResumeStartMs(file) / 1000 : 0)) <= 5) return null;
        }
        if (!isFinite(time) || time < 0) return null;
        if (duration > 0) time = Math.min(time, duration);
        var bytes = Number(file.bytes);
        return {ms: Math.round(time * 1000), bytes: bytes > 0 && duration > 0 ?
            Math.min(bytes - 1, Math.max(0, Math.floor(bytes * time / duration))) : undefined};
    }

    function kinoWarmHandle(path, state, base, auth) {
        return state && state.session_id !== undefined && state.session_id !== null && state.shared === false ?
            {path: path + '/' + encodeURIComponent(String(state.session_id)), base: base, auth: auth} : null;
    }

    function cancelWarm(handle) {
        if (handle && handle.base === server() && handle.auth === token()) api('DELETE', handle.path, undefined);
    }

    // A private session is owned by our own request. If all slots are busy,
    // fail preparation rather than moving or cancelling another viewer's.
    function kinoWarm(ctx, item, start, seconds, existing, done, failed) {
        var path = warmPath(ctx, item), base = server(), auth = token();
        function post(to, own, refused) {
            var body = {seconds: seconds, start_ms: start.ms};
            if (start.bytes !== undefined) body.start_bytes = start.bytes;
            if (own) body.new_session = true;
            postTimed(to, body, function (state) {
                var handle = kinoWarmHandle(path, state, base, auth);
                if (!handle) return failed({status: 503, detail: 'Нет свободной отдельной сессии предзагрузки'});
                done(state, handle);
            }, refused, 25000);
        }
        function open() { post(path, true, failed); }
        if (existing && existing.base === base && existing.auth === auth && existing.path.indexOf(path + '/') === 0)
            post(existing.path, false, function (problem) { if (problem.status === 404) open(); else failed(problem); });
        else open();
    }

    // /play gets URLs without the shared buffer. Start a separate buffer only
    // after the player position is known. A legacy server still gets byte fallback.
    function kinoAskPlay(ctx, item, resume, direct, seconds, gone, done, failed) {
        var start = kinoStartAt(ctx, item, resume, direct), source = String(ctx.link || '');
        var originalGone = gone, base = server(), auth = token();
        gone = function () { return originalGone() || base !== server() || auth !== token(); };
        var body = {link: ctx.hash, file: item.file.index, prebuffer_seconds: 0, ttl_seconds: LINK_TTL};
        if (start) { body.start_ms = start.ms; if (start.bytes !== undefined) body.start_bytes = start.bytes; }
        if (ctx.temporary) {
            body.temporary = true;
            if (/^magnet:/i.test(source)) body.link = source;
        }
        function send() {
            if (gone()) return;
            postTimed('/api/v1/play', body, function (play) {
                if (gone()) return;
                if (!play || !play.url) return failed({status: 502, detail: 'Seedpipe не вернул адрес файла'});
                play.kinoStartMs = start ? start.ms : kinoPlayResumeMs(play, item.file);
                if (!seconds) return done(play);
                play.kinoWarmStart = start || {ms: play.kinoStartMs, bytes: Number(play.start_bytes) || 0};
                kinoWarm(ctx, item, play.kinoWarmStart, seconds, item.kinoWarm,
                    function (state, handle) {
                        if (gone()) { if (!item.kinoWarm || item.kinoWarm.path !== handle.path) cancelWarm(handle); return; }
                        item.kinoWarm = handle;
                        play.kinoWarm = handle;
                        play.prebuffer = state;
                        done(play);
                    }, function (problem) {
                        if (gone()) return;
                        // Explicit playback may proceed without warming when all
                        // private slots are occupied. Manual Prepare reports failure.
                        if (ctx.starting && problem.status === 503) return done(play);
                        failed(problem);
                    });
            }, failed, 90000);
        }
        if (!ctx.temporary || !/^https?:/i.test(source)) return send();
        api('GET', '/api/v1/torrents/' + ctx.hash, undefined, send, function (problem) {
            if (gone()) return;
            if (problem.status !== 404) return send();
            var add = addBody(source, ctx.movie);
            add.temporary = true;
            api('POST', '/api/v1/torrents', add, send, failed, 60000);
        });
    }

    function prepareItem(ctx, item) {
        if (ctx.cancelled || ctx.starting || item.preparation) return;
        stopAutoWarm(ctx);
        var preparation = {}, deadline = Date.now() + 30000;
        item.preparation = preparation;
        item.prepareLabel.text(t('seedpipe_preparing'));
        var active = function () { return !ctx.cancelled && item.preparation === preparation; };
        var failed = function (problem) {
            if (!active()) return;
            item.preparation = null;
            item.prepareLabel.text('');
            notify(problem);
        };
        var show = function (state) {
            if (!active()) return;
            if (state.ready) {
                item.prepareLabel.text(t('seedpipe_prepared'));
                setTimeout(function () {
                    if (active()) { item.preparation = null; item.prepareLabel.text(''); }
                }, 50000);
                return;
            }
            if (Date.now() >= deadline) {
                item.preparation = null;
                item.prepareLabel.text(t('seedpipe_prepare_waiting'));
                return;
            }
            item.prepareLabel.text(t('seedpipe_preparing') + ' ' + Math.max(0, Math.min(100, Math.round(state.percent || 0))) + '%');
            setTimeout(function () {
                if (active() && item.kinoWarm && item.kinoWarm.base === server() && item.kinoWarm.auth === token()) api('GET', item.kinoWarm.path, undefined, show, failed, 5000);
            }, 1000);
        };
        var ask = function () {
            if (!active()) return;
            kinoAskPlay(ctx, item, null, null, prebufferSeconds() || 'auto', function () { return !active(); }, function (play) {
                deadline = Date.now() + 30000;
                if (play.prebuffer) show(play.prebuffer);
            }, failed);
        };
        if (ctx.temporary) return ask();
        api('GET', '/api/v1/torrents/' + ctx.hash, undefined, ask, failed);
    }

    function playItem(ctx, item, resume, direct) {
        if (ctx.cancelled) return;
        // One start at a time: a second OK while this one runs does nothing.
        if (ctx.starting) return;
        if (manualProgress[item.view.hash]) return Lampa.Noty.show('Подождите, сохраняется отметка просмотра');
        stopAutoWarm(ctx);
        item.preparation = null;
        item.prepareLabel.text('');
        var attempt = {};
        ctx.starting = attempt;
        var release = function () {
            if (ctx.starting === attempt) ctx.starting = null;
        };
        Lampa.Loading.start(function () {
            attempt.aborted = true;
            release();
            Lampa.Loading.stop();
        });
        var failed = function (problem) {
            if (attempt.aborted) return;
            Lampa.Loading.stop();
            release();
            notify(problem);
        };
        kinoAskPlay(ctx, item, resume, direct, prebufferSeconds(), function () { return attempt.aborted || ctx.cancelled; }, function (play) {
            if (attempt.aborted || ctx.cancelled) { cancelWarm(play.kinoWarm); release(); return; }
            Lampa.Loading.stop();
            var start = function () { release(); launch(ctx, item, play, resume, direct); };
            if (play.prebuffer && !play.prebuffer.ready) buffer(ctx, item, play, start, release);
            else start();
        }, failed);
    }

    function kinoBufferCard(movie) {
        movie = movie || {};
        // Only a real landscape backdrop; never use a portrait img as a backdrop.
        return {title: movie.title, name: movie.name, backdrop_path: movie.backdrop_path || '',
            images: movie.images, logo: movie.logo};
    }

    function kinoBufferPosterSources(movie) {
        movie = movie || {};
        var urls = [];
        function add(url) {
            if (typeof url !== 'string') return;
            if (/^\/\//.test(url)) url = (window.location.protocol === 'http:' ? 'http:' : 'https:') + url;
            if (/^https?:\/\//i.test(url) && urls.indexOf(url) === -1) urls.push(url);
        }
        // Prefer Lampa's configured TMDB mirror; retain Seedpipe's own poster
        // as the fallback if the mirror does not load on the TV.
        try {
            if (movie.poster_path && /^\/[^/]/.test(movie.poster_path) && Lampa.Api && typeof Lampa.Api.img === 'function') {
                add(Lampa.Api.img(movie.poster_path, 'w342'));
            } else add(movie.poster_path);
        } catch (_) {}
        add(movie.img);
        add(movie.poster);
        return urls;
    }

    function kinoAttachBufferPoster(loader, movie) {
        var sources = kinoBufferPosterSources(movie);
        var content = loader.find('.media-loading__content').first();
        if (!content.length || !sources.length || content.find('.kinopult-buffer-poster').length) return;
        var poster = $('<img class="kinopult-buffer-poster" alt="">');
        var at = 0;
        poster.on('load', function () { poster.addClass('kinopult-buffer-poster--loaded'); });
        poster.on('error', function () {
            if (++at < sources.length) poster.attr('src', sources[at]);
            else poster.remove();
        });
        content.prepend(poster);
        poster.attr('src', sources[at]);
    }

    function buffer(ctx, item, play, done, release) {
        var stopped = false;
        var timer = null;
        var warned = false;
        var lastReady = -1;
        var lastChange = Date.now();
        var path = play.kinoWarm && play.kinoWarm.path;
        var reopened = false;
        if (!path) return done();
        var stop = function () {
            stopped = true;
            clearTimeout(timer);
            Lampa.Loading.stop();
            release();
        };
        var finish = function () {
            if (stopped) return;
            stop();
            done();
        };
        // Back on the buffer screen: the user gave up on this file.
        Lampa.Loading.start(function () {
            if (!stopped) cancelWarm(play.kinoWarm);
            stop();
        }, autoLabel(play.prebuffer), { media: { first_title: plainText(item.title), card: kinoBufferCard(ctx.movie) } });
        // Scope the sizing to this instance of the native preloader.
        var loader = $('.media-loading--standalone').last().addClass('kinopult-buffering');
        kinoAttachBufferPoster(loader, ctx.movie);
        var peers = { active: 0, known: 0, seeders: 0 };
        var label = autoLabel(play.prebuffer);
        var show = function (state) {
            // Auto re-decides each second: name its choice under the progress.
            var now = autoLabel(state);
            if (now !== label && Lampa.Loading.setText) Lampa.Loading.setText(now);
            label = now;
            if (state.ready_bytes > lastReady) {
                lastReady = state.ready_bytes;
                lastChange = Date.now();
            }
            if (state.health === 'too_slow' && !warned) {
                warned = true;
                Lampa.Noty.show(t('seedpipe_too_slow'));
            }
            Lampa.Loading.setProgress(state.percent, {
                speed: Lampa.Utils.bytesToSize((state.download_bytes_per_sec || 0) * 8, true),
                active_peers: peers.active,
                total_peers: Math.max(peers.known, peers.active),
                seeders: peers.seeders,
                preloaded: state.ready_bytes || 0,
                preload_size: state.target_bytes || 0,
                eta: state.eta_ms === null || state.eta_ms === undefined ? null : state.eta_ms / 1000
            });
        };
        var tick = function () {
            if (stopped || ctx.cancelled || play.kinoWarm.base !== server() || play.kinoWarm.auth !== token()) { cancelWarm(play.kinoWarm); return stop(); }
            api('GET', '/api/v1/torrents/' + ctx.hash, undefined, function (torrent) {
                if (torrent) peers = { active: torrent.peers || 0, known: torrent.known_peers || 0, seeders: torrent.connected_seeders || 0 };
            });
            api('GET', path, undefined, function (state) {
                if (stopped) return;
                show(state);
                // Ready, or stuck for 30 s: start anyway, the player waits on its own.
                if (state.ready || Date.now() - lastChange > 30000) return finish();
                timer = setTimeout(tick, 1000);
            }, function (problem) {
                if (stopped) return;
                // The session ended (the player took over, or it lapsed), or the
                // server stays unreachable: just play. A passing error retries.
                if (problem.status === 404 && !reopened) {
                    reopened = true;
                    return kinoWarm(ctx, item, play.kinoWarmStart, prebufferSeconds() || 'auto', null, function (state, handle) {
                        if (stopped || ctx.cancelled) return cancelWarm(handle);
                        item.kinoWarm = play.kinoWarm = handle;
                        path = handle.path;
                        show(state);
                        if (state.ready) return finish();
                        timer = setTimeout(tick, 1000);
                    }, finish);
                }
                if (problem.status === 404 || Date.now() - lastChange > 30000) return finish();
                timer = setTimeout(tick, 1000);
            }, 5000);
        };
        show(play.prebuffer);
        timer = setTimeout(tick, 1000);
    }

    /** The playback credential from a signed URL: valid for every file of the torrent when from the playlist. */
    function credential(url) {
        var at = url.indexOf('?');
        return at < 0 ? '' : url.slice(at + 1);
    }

    function originOf(url) {
        var m = /^(https?:\/\/[^\/]+)/.exec(url);
        return m ? m[1] : server();
    }

    function subtitlesFor(file, origin, query) {
        var subs = (file.subtitles || []).map(function (s, index) {
            return { label: plainText(s.label || s.lang || ('#' + (index + 1))), url: origin + s.url + (s.url.indexOf('?') < 0 ? '?' : '&') + query, index: index };
        });
        return subs.length ? subs : false;
    }

    function launch(ctx, item, play, resume, direct) {
        if (ctx.cancelled) return;
        var selectedTimeline = item.view;
        if (play.kinoStartMs !== undefined || direct || resume || releaseResume(ctx, item)) {
            // Lampa shares the movie timeline across releases. Use this file's
            // position unless the user confirmed carrying over the other one.
            var time = play.kinoStartMs !== undefined ? play.kinoStartMs / 1000 : direct ? (direct.next ? 0 : kinoResumeStartMs(item.file) / 1000) :
                resume ? resume.time : play.resume_position_ms / 1000 || 0;
            var duration = resume ? resume.duration : (item.file.duration_ms || item.file.resume_duration_ms || 0) / 1000;
            selectedTimeline = {};
            Object.keys(item.view).forEach(function (key) { selectedTimeline[key] = item.view[key]; });
            selectedTimeline.time = time;
            selectedTimeline.duration = duration || item.view.duration || 0;
            selectedTimeline.percent = selectedTimeline.duration ? Math.min(100, Math.round(time / selectedTimeline.duration * 100)) : 0;
        }
        var origin = originOf(play.url);
        // Root-relative when the server cannot tell its own origin (a proxy that names no host).
        var mainUrl = /^\//.test(play.url) ? server() + play.url : play.url;
        var query = credential(play.playlist);
        var entry = function (it, url) {
            var data = {
                url: url,
                title: plainText(it.title),
                card: ctx.movie,
                timeline: it === item ? selectedTimeline : it.view,
                torrent_hash: ctx.hash,
                seedpipe_kino_diagnostics: { hash: ctx.hash, file: it.file.index, base: server() },
                seedpipe_file_index: Number(it.file.index),
                subtitles: subtitlesFor(it.file, origin, query)
            };
            if (it.ep) {
                data.season = it.ep.season;
                data.episode = it.ep.episode;
            }
            return data;
        };
        var playlist = ctx.items.map(function (it) {
            if (it === item) return entry(it, mainUrl);
            var stream = it.file.stream;
            return entry(it, origin + stream + (stream.indexOf('?') < 0 ? '?' : '&') + query);
        });
        var data = entry(item, mainUrl);
        // External players (Android, desktop) take the episodes from here;
        // Lampa's own player from Player.playlist below.
        data.playlist = playlist;
        // A card rebuilt from what seedpipe kept is too thin for Lampa's history.
        if (ctx.movie.id && !ctx.movie.seedpipe_partial) Lampa.Favorite.add('history', ctx.movie, 100);
        Lampa.Player.play(data);
        Lampa.Player.callback(function () {
            Lampa.Controller.toggle('modal');
        });
        Lampa.Player.playlist(playlist);
        if (ctx.opened) {
            var callback = ctx.opened;
            ctx.opened = null;
            callback();
        }
    }

    // ----------------------------------------------------- Seedpipe diagnostics
    function kinoDiagNumber(value) {
        return typeof value === 'number' && isFinite(value) && value >= 0;
    }

    function kinoDiagSeconds(value) {
        return (Math.round(value * 10) / 10).toLocaleString('ru-RU') + ' с';
    }

    function kinoDiagMiB(value) {
        return (Math.round(value * 10 / 1048576) / 10).toLocaleString('ru-RU');
    }

    // Only the contiguous range containing the current timestamp counts.
    function kinoDiagAhead(video) {
        if (!video || !kinoDiagNumber(video.currentTime) || video.readyState < 1 || !video.buffered) return null;
        var at = video.currentTime;
        for (var i = 0; i < video.buffered.length; i++) {
            var start = video.buffered.start(i);
            var end = video.buffered.end(i);
            if (kinoDiagNumber(start) && kinoDiagNumber(end) && at >= start && at < end) return end - at;
        }
        return 0;
    }

    function kinoDiagVideo(data) {
        try {
            var view = Lampa.Player.render();
            var video = view && view.find('video.player-video__video')[0];
            if (!video || !video.currentSrc || typeof data.url !== 'string') return null;
            var actual = new URL(video.currentSrc, window.location.href);
            var expected = new URL(data.url, window.location.href);
            return actual.host === expected.host &&
                actual.pathname === expected.pathname &&
                actual.search === expected.search ? video : null;
        } catch (e) { return null; }
    }

    function kinoDiagState(status, file) {
        if (!status || typeof status.state !== 'string') return 'Статус Seedpipe недоступен';
        if (status.state === 'stored' || status.state === 'asleep') return 'Нет активного чтения';
        if (status.state === 'failed') return 'Seedpipe сообщает об ошибке раздачи';
        if (!Array.isArray(status.streams)) return 'Список потоков недоступен';
        var streams = status.streams.filter(function (s) {
            return s && s.prebuffer === false && s.file_index === file;
        });
        if (!streams.length) return 'Seedpipe не видит открытого потока этого файла';
        if (streams.length !== 1) return 'Открытых HTTP-потоков этого файла: ' + streams.length + '. Однозначно выбрать один нельзя';
        var stream = streams[0], out = [];
        if (kinoDiagNumber(stream.buffer_seconds)) {
            out.push('Впереди около ' + kinoDiagSeconds(stream.buffer_seconds) + (stream.buffer_scan_limited === true ? ' (проверена часть)' : ''));
        } else if (kinoDiagNumber(stream.buffer_ready_bytes)) {
            out.push('Впереди ' + kinoDiagMiB(stream.buffer_ready_bytes) + ' МиБ' + (stream.buffer_scan_limited === true ? ' (проверена часть)' : ''));
        }
        if (stream.paused === true) out.push('Чтение приостановлено');
        else if (kinoDiagNumber(stream.waiting_ms)) out.push('Ждёт данные ' + kinoDiagSeconds(stream.waiting_ms / 1000));
        if (stream.health === 'too_slow') out.push('Загрузка не успевает по оценке Seedpipe');
        else if (stream.health === 'marginal') out.push('Скорость на грани по оценке Seedpipe');
        else if (stream.health === 'ok') out.push('Скорости хватает по оценке Seedpipe');
        return out.join(' · ') || 'Поток открыт; оценка буфера недоступна';
    }

    function kinoDiagBinding(data) {
        var marker = data && data.seedpipe_kino_diagnostics;
        return marker && typeof marker.base === 'string' && marker.base === server() &&
            typeof marker.hash === 'string' && /^[a-f0-9]{40}(?:[a-f0-9]{24})?$/i.test(marker.hash) &&
            kinoDiagNumber(marker.file) && Math.floor(marker.file) === marker.file ? marker : null;
    }

    function kinoDiagOpen(data) {
        var binding = kinoDiagBinding(data);
        if (!binding || !Lampa.Player.opened() || Lampa.Player.playdata() !== data) return;
        var rows = {}, sequence = 0, disposed = false;
        function write(key, value) {
            if (!disposed && rows[key]) rows[key].text(value);
        }
        function statusRow(key, title, subtitle) {
            return { title: title, subtitle: subtitle, noenter: true, onDraw: function (item) {
                rows[key] = item.find('.selectbox-item__subtitle');
            } };
        }
        function refresh() {
            if (disposed || !Lampa.Player.opened() || Lampa.Player.playdata() !== data) return;
            var run = ++sequence;
            var video = kinoDiagVideo(data);
            var ahead = kinoDiagAhead(video);
            var player = ahead === null ? 'Плеер не отдаёт данные буфера' : 'Впереди ' + kinoDiagSeconds(ahead);
            if (ahead !== null && video.paused) player += ' · Пауза';
            else if (ahead !== null && !video.ended && !video.seeking && video.readyState < 3) player += ' · Плеер ждёт данные';
            write('tv', player);
            write('seed', 'Запрашиваем состояние…');
            write('swarm', 'Запрашиваем скорость и подключения…');
            function current() {
                return !disposed && run === sequence && Lampa.Player.playdata() === data && binding.base === server();
            }
            api('GET', '/api/v1/torrents/' + binding.hash + '/status', undefined, function (value) {
                if (!current()) return;
                // Only use a response for the exact torrent requested.
                if (!value || value.info_hash !== binding.hash) value = null;
                write('seed', kinoDiagState(value, binding.file));
                var summary = [];
                if (value && value.transfer && kinoDiagNumber(value.transfer.download_bytes_per_sec)) {
                    summary.push('Загрузка ' + kinoDiagMiB(value.transfer.download_bytes_per_sec) + ' МиБ/с');
                }
                if (value && value.peers && kinoDiagNumber(value.peers.connected)) summary.push('Пиры: ' + value.peers.connected);
                if (value && value.peers && kinoDiagNumber(value.peers.seeders)) summary.push('Сиды: ' + value.peers.seeders);
                write('swarm', summary.join(' · ') || 'Данных нет');
            }, function () {
                if (!current()) return;
                write('seed', 'Статус Seedpipe недоступен');
                write('swarm', 'Данных нет');
            }, 2500);
        }
        function back() {
            disposed = true;
            if (Lampa.Player.opened() && Lampa.Player.playdata() === data) {
                Lampa.Controller.toggle(Lampa.Platform && Lampa.Platform.screen && Lampa.Platform.screen('mobile') ? 'player' : 'player_panel');
            }
        }
        Lampa.Select.show({
            title: 'Почему тормозит?', nomark: true, nohide: true,
            items: [
                statusRow('tv', 'Буфер плеера', 'Снимаем показания…'),
                statusRow('seed', 'Поток Seedpipe', 'Запрашиваем состояние…'),
                statusRow('swarm', 'Раздача целиком', 'Запрашиваем скорость и подключения…'),
                { title: 'Обновить снимок', selected: true, onSelect: refresh },
                { title: 'Закрыть', onSelect: function () {
                    if (typeof Lampa.Select.close === 'function') Lampa.Select.close();
                    else { Lampa.Select.hide(); back(); }
                } }
            ],
            onBack: back
        });
        refresh();
    }

    function kinoDiagInit() {
        var player = Lampa.Player;
        if (!player || !player.listener || !player.playdata || !player.opened || !Lampa.Select) return;
        if (Lampa.Select.listener && Lampa.Select.listener.follow) {
            Lampa.Select.listener.follow('preshow', function (event) {
                var data = player.playdata();
                var menu = event && event.active;
                if (!player.opened() || !kinoDiagBinding(data) || !menu || !Array.isArray(menu.items)) return;
                var methods = menu.items.map(function (item) { return item && item.method; });
                // Match only Lampa's video settings menu, not track/speed submenus.
                if (methods.indexOf('size') < 0 || methods.indexOf('speed') < 0 ||
                    methods.indexOf('subs') < 0 || methods.indexOf('kino-diagnostics') >= 0) return;
                menu.items.splice(1, 0, {
                    method: 'kino-diagnostics',
                    title: 'Почему тормозит?',
                    subtitle: 'Буфер плеера и состояние Seedpipe',
                    onSelect: function () { kinoDiagOpen(data); }
                });
            });
            return;
        }
        // Compatibility for builds without the native select-menu hook.
        var button = null;
        function clear() {
            if (button) button.remove();
            button = null;
        }
        player.listener.follow('ready', function () {
            clear();
            var data = player.playdata();
            if (!kinoDiagBinding(data) || !player.render) return;
            var view = player.render();
            var settings = view && view.find('.player-panel__settings').first();
            if (!settings || !settings.length) return;
            button = $('<div class="player-panel__button selector kino-diag-button" role="button" aria-label="Почему тормозит?" title="Почему тормозит?"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M2 12h4l3-6 5 12 3-6h5"/></svg></div>');
            button.on('hover:enter', function () { kinoDiagOpen(data); });
            settings.before(button);
        });
        player.listener.follow('destroy', clear);
    }


    // ------------------------------------------------------------- library

    var TMDB_PAGE = /^https:\/\/www\.themoviedb\.org\/(movie|tv)\/(\d+)$/;

    function isTv(movie) {
        return !!(movie.original_name || movie.number_of_seasons || movie.first_air_date);
    }

    /**
     * The card's page in this Lampa (`?card=ID&media=movie|tv&source=…`, the
     * address Lampa itself shows for a card), kept with the torrent as its
     * description link. Where Lampa runs from no web address (a file: page
     * in an app), the TMDB page instead, for TMDB and CUB cards.
     */
    function cardPage(movie) {
        if (!movie || !movie.id || !/^[\w-]+$/.test(String(movie.id))) return '';
        var media = isTv(movie) ? 'tv' : 'movie';
        var source = String(movie.source || Lampa.Storage.field('source') || 'tmdb');
        var origin = window.location.protocol + '//' + window.location.host;
        if (/^https?:$/.test(window.location.protocol) && window.location.host) {
            return origin + window.location.pathname + '?card=' + encodeURIComponent(movie.id) +
                '&media=' + media + '&source=' + encodeURIComponent(source);
        }
        if ((source === 'tmdb' || source === 'cub') && /^\d+$/.test(String(movie.id))) {
            return 'https://www.themoviedb.org/' + media + '/' + movie.id;
        }
        return '';
    }

    /** Card id, media and source from a description link `cardPage` wrote. */
    function cardLink(url) {
        url = String(url || '');
        var tmdb = TMDB_PAGE.exec(url);
        if (tmdb) return { id: tmdb[2], media: tmdb[1], source: 'tmdb', canonical: true };
        var query = url.split('#')[0].split('?')[1];
        if (!/^https?:\/\//.test(url) || !query) return null;
        var found = {};
        query.split('&').forEach(function (pair) {
            var at = pair.indexOf('=');
            if (at > 0) {
                try {
                    found[pair.slice(0, at)] = decodeURIComponent(pair.slice(at + 1).replace(/\+/g, ' '));
                } catch (e) { /* not ours */ }
            }
        });
        if (!found.card || !/^[\w-]+$/.test(found.card) || (found.media !== 'movie' && found.media !== 'tv')) return null;
        return { id: found.card, media: found.media, source: found.source || 'tmdb' };
    }

    function linkedReleases(movie, torrents) {
        var media = isTv(movie) ? 'tv' : 'movie';
        var source = String(movie.source || Lampa.Storage.field('source') || 'tmdb').toLowerCase();
        return (torrents || []).filter(function (torrent) {
            var link = cardLink(torrent.description_url);
            return torrent.persisted !== false && !torrent.temporary && /^[a-f0-9]{40,64}$/i.test(torrent.info_hash || '') &&
                link && String(link.id) === String(movie.id) && link.media === media &&
                (link.source.toLowerCase() === source || link.canonical && source === 'cub');
        });
    }

    function quickChoice(movie, fileList, hash) {
        var ctx = {movie: movie};
        var videos = (fileList || []).filter(function (f) {
            return f && Array.isArray(f.path) && f.path.length && VIDEO.indexOf(extension(baseName(f))) >= 0;
        });
        var marks = kinoCompletionMarks(), link = cardLink(cardPage(movie));
        var resume = videos.filter(function (f) {
            return f.resume_in_progress && f.resume_position_ms > 0 && !kinoIsComplete({
                info_hash: hash, file_index: f.index, resume_at: f.resume_at,
                resume_position_ms: f.resume_position_ms, duration_ms: f.duration_ms || f.resume_duration_ms
            }, link, marks);
        })
            .sort(function (a, b) { return resumeTime(b) - resumeTime(a); })[0];
        if (resume) {
            return {index: resume.index, ep: isTv(movie) && frameEpisode(ctx, {file: resume, ep: episodeOf(resume, true)}), ms: kinoResumeStartMs(resume)};
        }
        if (!isTv(movie)) return null;
        var rows = videos.map(function (f) { return {file: f, ep: frameEpisode(ctx, {file: f, ep: episodeOf(f, true)})}; })
            .filter(function (it) { return !!it.ep; });
        function same(a, b) { return a.ep.season === b.ep.season && a.ep.episode === b.ep.episode; }
        var seen = rows.filter(function (it) { return it.file.watched || it.file.resume_finished; })
            .sort(function (a, b) { return resumeTime(b.file) - resumeTime(a.file) || b.ep.season - a.ep.season || b.ep.episode - a.ep.episode; })[0];
        if (!seen || rows.filter(function (it) { return same(it, seen); }).length !== 1) return null;
        var next = rows.filter(function (it) { return it.ep.season === seen.ep.season && it.ep.episode === seen.ep.episode + 1; });
        if (!next.length && !rows.some(function (it) { return it.ep.season === seen.ep.season && it.ep.episode > seen.ep.episode; })) {
            var season = rows.filter(function (it) { return it.ep.season === seen.ep.season + 1 && it.ep.episode === 1; });
            // Only cross into a new season when the catalog knows that was the finale.
            var seasons = movie.seasons || [];
            if (seasons.some && seasons.some(function (s) {
                return Number(s.season_number) === seen.ep.season && Number(s.episode_count) === seen.ep.episode;
            })) next = season;
        }
        if (next.length !== 1 || next[0].file.watched || next[0].file.resume_finished) return null;
        return {index: next[0].file.index, ep: next[0].ep, next: true};
    }

    function cardQuickResume(e) {
        var object = e.object;
        var movie = e.data && e.data.movie;
        if (!movie || !movie.id || movie.adult || !object || !object.activity) return;
        var root = object.activity.render();
        if (!root || !root.find || !root.find('.view--seedpipe-card').length || root.find('.kinopult-quick-resume').length) return;
        var silent = function () {};
        api('GET', '/api/v1/torrents?sort=added&order=desc&limit=200', undefined, function (all) {
            if (Lampa.Activity.active() !== object) return;
            var releases = linkedReleases(movie, all);
            if (!releases.length) return;
            api('GET', '/api/v1/resume', undefined, function (resume) {
                if (Lampa.Activity.active() !== object) return;
                var marks = kinoCompletionMarks();
                resume = kinoLocalSnapshot({torrents: all, resume: resume || []}).resume;
                var match = (resume || []).filter(function (entry) {
                    return releases.some(function (torrent) {
                        return torrent.info_hash === entry.info_hash &&
                            !kinoIsComplete(entry, cardLink(torrent.description_url), marks);
                    });
                }).sort(function (a, b) { return kinoResumeStamp(b) - kinoResumeStamp(a); })[0];
                // A completed movie must not fall back to a stale release.
                if (!match && !isTv(movie)) return;
                var hash = match ? match.info_hash : releases[0].info_hash;
                api('GET', '/api/v1/torrents/' + hash + '/files', undefined, function (files) {
                    if (Lampa.Activity.active() !== object || root.find('.kinopult-quick-resume').length) return;
                    var choice = quickChoice(movie, kinoLocalOverlay(hash, files), hash);
                    var seed = root.find('.view--seedpipe-card').first();
                    if (!choice || !seed.length) return;
                    var episode = choice.ep ? ' · С' + choice.ep.season + ' Е' + choice.ep.episode : '';
                    var title = (choice.next ? 'Следующая серия' : 'Продолжить') + episode +
                        (choice.ms ? ' · ' + timeLabel(choice.ms) : '');
                    var button = $('<div class="full-start__button selector kinopult-quick-resume"></div>');
                    button.append($('<span></span>').text(title));
                    button.on('hover:enter', function () { openRegistered(hash, movie, choice.index, 'content', choice); });
                    seed.after(button);
                    if ((Lampa.Controller.enabled() || {}).name === 'content' && Lampa.Controller.collectionAppend) {
                        Lampa.Controller.collectionAppend(button[0]);
                    }
                }, silent, 4500);
            }, silent, 4500);
        }, silent, 4500);
    }

    function confirmSeedpipeRemoval(data, back, done) {
        if (!/^[a-f0-9]{40,64}$/i.test(data.hash || '')) return;
        Lampa.Select.show({
            title: 'Удалить раздачу из Seedpipe?',
            items: [
                { title: 'Оставить раздачу' },
                { title: 'Удалить раздачу', subtitle: 'Позиция и отметки Seedpipe для этой раздачи будут удалены', remove: true }
            ],
            onBack: function () { Lampa.Controller.toggle(back); },
            onSelect: function (choice) {
                Lampa.Controller.toggle(back);
                if (!choice.remove) return;
                var path = '/api/v1/torrents/' + data.hash;
                api('GET', path, undefined, function (torrent) {
                    if (!torrent || typeof torrent.streams !== 'number') {
                        return Lampa.Noty.show('Не удалось проверить воспроизведение. Раздача не удалена.');
                    }
                    if (torrent.streams > 0) return Lampa.Noty.show('Сначала останови воспроизведение. Раздача не удалена.');
                    api('DELETE', path, undefined, done, notify);
                }, notify);
            }
        });
    }

    /** The Lampa card a torrent was added for, rebuilt from what seedpipe kept. */
    function cardOf(torrent) {
        var title = torrent.title || torrent.display_title || torrent.name;
        var movie = { title: title, img: torrent.poster_url, poster: torrent.poster_url };
        var path = tmdbPoster(torrent.poster_url);
        if (path) movie.poster_path = path;
        var link = cardLink(torrent.description_url);
        if (link) {
            movie.seedpipe_partial = true;
            movie.id = /^\d+$/.test(link.id) ? parseInt(link.id, 10) : link.id;
            movie.source = link.source;
            if (link.media === 'tv') {
                movie.name = title;
                movie.original_name = torrent.original_title || title;
            } else {
                movie.original_title = torrent.original_title || title;
            }
        }
        return movie;
    }

    /**
     * Seedpipe's torrents as a page of posters, like Lampa's own torrent
     * list: what is being watched first (it opens on that file), then the
     * rest, newest first.
     */
    function TorrentsPage(object) {
        object.params = object.params || {};
        object.params.empty = { title: t('seedpipe_empty'), descr: t('seedpipe_empty_descr') };
        var page = Lampa.Maker.make('Category', object);
        var cardModules = Lampa.Maker.module('Card').only('Card', 'Release', 'Callback');
        page.use({
            onCreate: function () {
                var self = this;
                var failed = function (problem) {
                    notify(problem);
                    self.empty();
                };
                api('GET', '/api/v1/resume', undefined, function (resume) {
                    api('GET', '/api/v1/torrents?sort=added&order=desc&limit=500', undefined, function (torrents) {
                        var byHash = {};
                        (torrents || []).forEach(function (torrent) { byHash[torrent.info_hash] = torrent; });
                        var seen = {};
                        var cards = [];
                        var add = function (torrent, file) {
                            if (!torrent || seen[torrent.info_hash]) return;
                            seen[torrent.info_hash] = true;
                            var movie = cardOf(torrent);
                            cards.push({
                                title: movie.title,
                                original_title: movie.original_title,
                                original_name: movie.original_name,
                                poster: torrent.poster_url,
                                img: torrent.poster_url,
                                poster_path: movie.poster_path,
                                release_date: '',
                                hash: torrent.info_hash,
                                file: file,
                                movie: movie,
                                params: { module: cardModules }
                            });
                        };
                        (resume || []).forEach(function (entry) {
                            add(byHash[entry.info_hash] || entry, entry.file_index);
                        });
                        (torrents || []).forEach(function (torrent) { if (!torrent.temporary) add(torrent); });
                        if (cards.length) self.build({ results: cards });
                        else self.empty();
                    }, failed);
                }, failed);
            },
            onInstance: function (item, data) {
                item.use({
                    onEnter: function () {
                        if (!this.disabled) openRegistered(data.hash, data.movie, data.file, 'content');
                    },
                    onFocus: function () {
                        Lampa.Background.change(Lampa.Utils.cardImgBackground(data));
                    },
                    onLong: function () {
                        if (this.disabled) return;
                        var card = this;
                        var enabled = Lampa.Controller.enabled().name;
                        var menu = [];
                        if (data.movie.id) {
                            menu.push({
                                title: t('title_card'),
                                onSelect: function () {
                                    Lampa.Router.call('full', data.movie);
                                }
                            });
                        }
                        menu.push({
                            title: t('seedpipe_delete'),
                            subtitle: t('seedpipe_delete_descr'),
                            onSelect: function () {
                                confirmSeedpipeRemoval(data, enabled, function () {
                                    card.disable();
                                    Lampa.Noty.show(t('seedpipe_deleted'));
                                });
                            }
                        });
                        Lampa.Select.show({
                            title: t('title_action'),
                            items: menu,
                            onBack: function () { Lampa.Controller.toggle(enabled); }
                        });
                    }
                });
            }
        });
        return page;
    }

    /** Lampa's own torrent list page, kept to restore it when Seedpipe stops replacing it. */
    var lampaTorrentsPage = null;
    var menuButton = null;

    /**
     * Lampa's menu editor keeps the order of menu entries by their text and
     * puts entries it has not seen last: the first time, file Seedpipe's
     * just before Lampa's torrents entry. Once there, a move in the editor wins.
     */
    function placeInMenuOrder(before) {
        try {
            var order = Lampa.Storage.get('menu_sort', '[]');
            var name = t('seedpipe_name');
            if (!Array.isArray(order) || !order.length || order.indexOf(name) >= 0) return;
            var at = order.indexOf(before);
            if (at < 0) return;
            order.splice(at, 0, name);
            Lampa.Storage.set('menu_sort', order);
        } catch (e) { /* the editor's own order then applies */ }
    }

    /** Lampa 3 builds pages with Lampa.Maker; older Lampa gets a plain list instead. */
    function hasPages() {
        return !!(Lampa.Maker && typeof Lampa.Maker.make === 'function' && typeof Lampa.Maker.module === 'function');
    }

    /** Seedpipe's torrents as a simple list, for Lampa without Lampa.Maker. */
    function torrentList() {
        var enabled = Lampa.Controller.enabled().name;
        api('GET', '/api/v1/torrents?sort=added&order=desc&limit=200', undefined, function (torrents) {
            var items = (torrents || []).filter(function (torrent) { return !torrent.temporary; }).map(function (torrent) {
                // Lampa renders Select items through a template: markup.
                return { title: escapeHtml(torrent.title || torrent.name), subtitle: escapeHtml(Lampa.Utils.bytesToSize(torrent.size_bytes)), torrent: torrent };
            });
            if (!items.length) items.push({ title: t('seedpipe_empty'), empty: true });
            Lampa.Select.show({
                title: t('seedpipe_name'),
                items: items,
                onBack: function () { Lampa.Controller.toggle(enabled); },
                onSelect: function (item) {
                    if (item.empty) return Lampa.Controller.toggle(enabled);
                    openRegistered(item.torrent.info_hash, cardOf(item.torrent), undefined, enabled);
                }
            });
        }, notify);
    }

    function replacingMyTorrents() {
        return Lampa.Storage.field('kinopult_mytorrents') === true;
    }

    /**
     * Seedpipe's page in place of Lampa's "My torrents", or as its own menu
     * entry just before it (when not replacing, or when Lampa shows none).
     */
    function placePages() {
        if (lampaTorrentsPage === null) lampaTorrentsPage = Lampa.Component.get('mytorrents') || false;
        var pages = hasPages();
        var replace = pages && replacingMyTorrents();
        if (replace) Lampa.Component.add('mytorrents', TorrentsPage);
        else if (lampaTorrentsPage) Lampa.Component.add('mytorrents', lampaTorrentsPage);
        if (!menuButton) {
            menuButton = Lampa.Menu.addButton(ICON, t('seedpipe_name'), function () {
                if (pages) Lampa.Router.call('seedpipe', { title: t('seedpipe_name') });
                else torrentList();
            }).attr('data-action', 'seedpipe');
        }
        // The menu may not be in the page yet when plugins start: search its own element.
        var menu = typeof Lampa.Menu.render === 'function' ? Lampa.Menu.render() : $('.menu');
        var lampaItem = menu.find('.menu__item[data-action="mytorrents"]');
        if (lampaItem.length) {
            lampaItem.first().before(menuButton);
            placeInMenuOrder(lampaItem.first().find('.menu__text').text().trim());
        }
        menuButton.toggleClass('hide', replace && lampaItem.length > 0);
    }

    // --------------------------------------------------------------- set up

    function settings() {
        Lampa.SettingsApi.addComponent({ component: 'seedpipe', name: 'КиноПульт · Seedpipe', icon: ICON });
        Lampa.SettingsApi.addParam({
            component: 'seedpipe',
            param: { name: 'kinopult_hero', type: 'trigger', default: true },
            field: { name: 'Афиша и оценка', description: 'Кинооформление карточки и рейтинг из текущего каталога.' }
        });
        Lampa.SettingsApi.addParam({
            component: 'seedpipe',
            param: { name: 'kinopult_trailer', type: 'trigger', default: true },
            field: { name: 'Трейлер рядом со «Смотреть»', description: 'Отдельная кнопка для штатных трейлеров Lampa, если они есть.' }
        });
        Lampa.SettingsApi.addParam({
            component: 'seedpipe',
            param: { name: 'kinopult_server', type: 'input', values: '', default: '', placeholder: SCRIPT_ORIGIN },
            field: { name: t('seedpipe_url'), description: t('seedpipe_url_descr') },
            onChange: kinoServerChanged
        });
        Lampa.SettingsApi.addParam({
            component: 'seedpipe',
            param: { name: 'kinopult_pair_access', type: 'button' },
            field: { name: 'Подключение по двузначному коду', description: 'Только по вашему запросу. Сверьте код в Seedpipe и разрешите доступ. Для старых версий используйте токен ниже.' },
            onChange: kinoPairModal
        });
        Lampa.SettingsApi.addParam({
            component: 'seedpipe',
            param: { name: 'kinopult_control_token', type: 'input', values: '', default: '', placeholder: 'Токен управления' },
            field: { name: t('seedpipe_token'), description: t('seedpipe_token_descr') },
            onChange: kinoTokenChanged
        });
        Lampa.SettingsApi.addParam({
            component: 'seedpipe',
            param: { name: 'kinopult_intercept', type: 'trigger', default: false },
            field: { name: t('seedpipe_intercept'), description: t('seedpipe_intercept_descr') }
        });
        Lampa.SettingsApi.addParam({
            component: 'seedpipe',
            param: { name: 'kinopult_mytorrents', type: 'trigger', default: false },
            field: { name: t('seedpipe_mytorrents'), description: t('seedpipe_mytorrents_descr') },
            onChange: function () { placePages(); }
        });
        Lampa.SettingsApi.addParam({
            component: 'seedpipe',
            param: { name: 'seedpipe_keep', type: 'trigger', default: true },
            field: { name: t('seedpipe_keep'), description: t('seedpipe_keep_descr') }
        });
        migratePrebuffer();
        var seconds = { auto: t('seedpipe_prebuffer_auto'), off: t('seedpipe_prebuffer_off') };
        PREBUFFER_CHOICES.forEach(function (n) { seconds[n + 's'] = n + ' ' + t('seedpipe_seconds'); });
        Lampa.SettingsApi.addParam({
            component: 'seedpipe',
            param: { name: 'seedpipe_prebuffer', type: 'select', values: seconds, default: 'auto' },
            field: { name: t('seedpipe_prebuffer'), description: t('seedpipe_prebuffer_descr') }
        });
        Lampa.SettingsApi.addParam({
            component: 'seedpipe',
            param: { name: 'kinopult_pause_saver', type: 'trigger', default: true },
            field: { name: 'КиноПульт: заставка при паузе', description: 'Постер, название, часы и прогресс через 1 минуту бездействия на паузе Seedpipe. В других разделах работает таймер Lampa.' }
        });
        Lampa.SettingsApi.addParam({
            component: 'seedpipe',
            param: { name: 'seedpipe_test', type: 'button' },
            field: { name: t('seedpipe_test'), description: 'seedpipe ' + VERSION },
            onChange: function () {
                api('GET', '/api/v1/torrents?limit=1', undefined, function () {
                    Lampa.Noty.show(escapeHtml(t('seedpipe_connected') + ' (' + server() + ')'));
                }, notify, 10000);
            }
        });
    }

    function startSeedpipeSearch(movie) {
        var name = movie.title || movie.name || movie.original_title || movie.original_name;
        if (!name) return;
        var original = movie.original_title || movie.original_name || name;
        var year = String(movie.first_air_date || movie.release_date || '').slice(0, 4);
        var suffix = /^\d{4}$/.test(year) && year !== '0000' ? ' ' + year : '';
        var queries = {
            df: original, df_year: original + suffix,
            df_lg: original + ' ' + name, df_lg_year: original + ' ' + name + suffix,
            lg: name, lg_year: name + suffix,
            lg_df: name + ' ' + original, lg_df_year: name + ' ' + original + suffix
        };
        Lampa.Activity.push({
            url: '', title: t('seedpipe_name'), component: 'torrents',
            search: queries[Lampa.Storage.field('parse_lang')] || original,
            search_one: name, search_two: original, movie: movie,
            page: 1, seedpipeCardSearch: true
        });
    }

    function addSeedpipeCardButton(object, movie, full) {
        if (!movie || !object || !object.activity || typeof object.activity.render !== 'function') return;
        if (!(movie.title || movie.name || movie.original_title || movie.original_name)) return;
        var root = object.activity.render();
        if (!root || typeof root.find !== 'function' || root.find('.view--seedpipe-card').length) return;
        var torrent = root.find('.view--torrent.selector').not('.hide').first();
        if (!torrent.length) return; // Respect Lampa's setting and profile restrictions.
        function watchButton() {
            var native = root.find('.button--play').first();
            if (native.length) return native;
            var legacy = root.find('.full-start__button.selector').not('.hide').filter(function () {
                return /^(смотреть|watch|дивитися)$/i.test($(this).text().trim());
            }).first();
            return legacy.length ? legacy : root.find('.view--online.selector').not('.hide').first();
        }
        var button = $('<div class="full-start__button selector view--seedpipe-card" aria-label="Seedpipe">' +
            ICON + '<span>Seedpipe</span></div>');
        button.on('hover:enter', function () { startSeedpipeSearch(movie); });
        var watch = watchButton();
        (watch.length ? watch : torrent).before(button);
        var start = full && full.items && full.items[0];
        if (start && start.html && start.html[0] && start.html[0].contains(button[0])) {
            if (!start.last) start.last = button[0];
            button.on('hover:focus', function () { start.last = button[0]; });
        }
        // Older builds or online plugins may add the Watch button just after the full event.
        var userMoved = false;
        root.one('keydown.seedpipeCard mousedown.seedpipeCard touchstart.seedpipeCard', function () { userMoved = true; });
        setTimeout(function () {
            root.off('keydown.seedpipeCard mousedown.seedpipeCard touchstart.seedpipeCard');
            if (Lampa.Activity.active() !== object || userMoved ||
                (Lampa.Controller.enabled() || {}).name !== 'content' || button[0].offsetParent === null) return;
            var focused = root.find('.selector.focus').first()[0];
            watch = watchButton();
            if (watch.length && button[0].nextElementSibling !== watch[0]) watch.before(button);
            if (!focused || focused === torrent[0] || focused === watch[0] ||
                $(focused).hasClass('button--priority')) {
                if (!start && typeof Lampa.Controller.collectionAppend === 'function') Lampa.Controller.collectionAppend(button[0]);
                Lampa.Controller.collectionFocus(button, root);
            }
        }, 90);
    }

    // КиноПульт: uses the card's already loaded metadata and Lampa's native trailer action.
    function kinoRating(movie) {
        var score = Number(movie.vote_average);
        if (!isFinite(score) || score <= 0 || score > 10) return null;
        var count = Number(movie.vote_count);
        if (movie.vote_count != null && (!isFinite(count) || count <= 0)) return null;
        return {
            source: String(movie.source || '').toLowerCase() === 'tmdb' ? 'TMDB' : 'Оценка',
            score: score.toFixed(1).replace('.', ','),
            count: count > 0 ? String(Math.floor(count)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' голос.' : ''
        };
    }

    function addKinoStyle() {
        if (document.getElementById('kinopult-local-style')) return;
        var style = document.createElement('style');
        style.id = 'kinopult-local-style';
        style.textContent = [
            '.kinopult-card .full-start__background.loaded{opacity:.56;object-fit:cover;object-position:center 37%;filter:saturate(.87)}',
            '.kinopult-card .full-start-new__right{min-width:0}.kinopult-card .full-start-new__title,.kinopult-card .full-start__title{overflow-wrap:break-word;line-height:1.12}',
            '@media (min-width:768px){.kinopult-card .full-start-new__poster img,.kinopult-card .full-start__poster img{object-fit:contain;object-position:center}}',
            '.media-loading--standalone.kinopult-buffering{background:radial-gradient(ellipse at 50% 30%,#0d2118 0%,#07130e 52%,#040a07 100%)}',
            '.kinopult-buffering .media-loading__backdrop{width:100%;height:100%;object-fit:cover;object-position:center 40%;opacity:.38}',
            '.kinopult-buffering .kinopult-buffer-poster{display:none;box-sizing:border-box;max-width:23vw;max-height:29vh;width:auto;height:auto;object-fit:contain;border-radius:.6em;box-shadow:0 .6em 2em rgba(0,0,0,.52);margin-bottom:.9em}',
            '.kinopult-buffering .kinopult-buffer-poster--loaded{display:block}',
            '@media(max-height:600px){.kinopult-buffering .kinopult-buffer-poster{max-height:24vh;margin-bottom:.5em}}',
            '.kinopult-buffering .media-loading__mark,.kinopult-buffering .media-loading__mark-content{width:34em;max-width:78vw;height:8em;max-height:25vh}',
            '.kinopult-buffering .media-loading__logo{max-width:100%;max-height:100%;width:auto;height:auto;object-fit:contain}',
            '.kinopult-buffering .media-loading__title{font-size:2.7em;line-height:1.15;overflow-wrap:break-word}',
            '.kinopult-buffering .media-loading__status{max-width:90%;border:1px solid rgba(97,142,114,.22);background:rgba(9,24,16,.95);border-radius:1em}',
            '@media(min-width:1100px){.kinopult-buffering .media-loading__mark,.kinopult-buffering .media-loading__mark-content{width:40em}}',
            '.kinopult-card .full-start-new__poster img,.kinopult-card .full-start__poster img{border-radius:.45em;box-shadow:0 .4em 1.8em rgba(0,0,0,.38)}',
            '.kinopult-rating{display:inline-flex;align-items:center;flex-wrap:wrap;box-sizing:border-box;max-width:100%;margin:.6em 0 .15em;padding:.22em .62em;border:1px solid rgba(255,255,255,.18);border-radius:.4em;background:rgba(0,0,0,.18);color:#e0e0e0;font-size:.88em;line-height:1.3}',
            '@media (min-width:1100px){.kinopult-card .full-start-new__left{width:17em;max-width:23vw;margin-right:2.2em}.kinopult-card .full-start-new__body{align-items:center}}',
            '.kinopult-rating > span,.kinopult-rating > strong,.kinopult-rating > small{position:static;display:block;flex:0 0 auto;margin-block:0;margin-top:.12em;margin-bottom:.12em;line-height:1.35}.kinopult-rating > strong{margin-left:.55em;color:#eeeeee;font-size:1.14em;font-variant-numeric:tabular-nums}.kinopult-rating > small{box-sizing:border-box;max-width:100%;margin-left:.7em;padding-left:.7em;border-left:1px solid rgba(255,255,255,.18);color:#c4c4c4;font-size:.88em;white-space:normal}',
            '.kinopult-shelf-card.focus .kinopult-shelf-progress{background:#183a29;color:#e1ede5;border-color:#739a82}',
            '.view--kinopult-trailer > span{white-space:nowrap}',
            '.kinopult-shelf-progress{margin:.3em 0 .1em;padding:.26em .52em;border-radius:.35em;background:#0c2016;color:#d8eddf;border:1px solid rgba(97,142,114,.24);font-size:.72em;line-height:1.35;font-variant-numeric:tabular-nums;white-space:normal}',
            '.kinopult-pause{position:absolute;top:0;right:0;bottom:0;left:0;background:radial-gradient(ellipse at 30% 35%,#10271a 0%,#08170f 46%,#030906 100%);color:#aec9b6;overflow:hidden;pointer-events:none;font-family:inherit}',
            '.kinopult-pause__panel{position:absolute;top:0;right:0;bottom:0;left:0;box-sizing:border-box;animation:kinopult-pause-drift 240s ease-in-out infinite}',
            '.kinopult-pause__tag{position:absolute;top:7.5%;left:8%;font-size:1.8vw;line-height:1.3;font-weight:500;color:#95b9a1}',
            '.kinopult-pause__tag b{display:inline-block;vertical-align:middle;margin-right:.65em;color:#75ad8a;font-size:1.1em;line-height:1}',
            '.kinopult-pause__clock{position:absolute;top:6%;right:8%;font-size:5.2vw;font-weight:300;font-variant-numeric:tabular-nums;letter-spacing:.02em;color:#b9d7c1;line-height:1.04;text-align:right}',
            '.kinopult-pause__cover{position:absolute;top:20%;left:8%;width:25%;height:63%;overflow:hidden;text-align:left}',
            '.kinopult-pause__cover img{display:block;width:100%;height:100%;object-fit:contain;object-position:left center;border-radius:.6em;opacity:.90}',
            '.kinopult-pause__info{position:absolute;left:39%;right:8%;top:27%;height:40%;overflow:hidden;text-align:left;box-sizing:border-box}',
            '.kinopult-pause__title{color:#d8eddf;font-size:3.65vw;font-weight:650;line-height:1.12;overflow:hidden;overflow-wrap:break-word;margin:0 0 .28em;max-height:2.24em;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2}',
            '.kinopult-pause__episode{font-size:1.55vw;line-height:1.3;color:#8ab99b;margin:0 0 .4em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
            '.kinopult-pause__episode-title{font-size:2.05vw;line-height:1.22;color:#bbd6c4;max-height:2.44em;overflow:hidden;overflow-wrap:break-word;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2}',
            '.kinopult-pause__progress{position:absolute;left:39%;right:8%;bottom:18%;box-sizing:border-box}',
            '.kinopult-pause__times{position:relative;display:block;width:100%;height:2em;font-size:1.42vw;line-height:1.6;font-variant-numeric:tabular-nums;color:#bbd6c4}',
            '.kinopult-pause__time{position:absolute;left:0;top:0;white-space:nowrap}.kinopult-pause__remaining{position:absolute;right:0;top:0;white-space:nowrap;text-align:right;color:#91b8a0}',
            '.kinopult-pause__track{width:100%;height:.41vw;min-height:4px;background:#173524;border-radius:20px;overflow:hidden}.kinopult-pause__track>div{height:100%;background:#7fa88e;border-radius:20px}',
            '.kinopult-pause__hint{position:absolute;left:39%;right:8%;bottom:7%;font-size:1.18vw;line-height:1.4;color:#86ab94;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
            '.kinopult-pause--no-cover .kinopult-pause__cover{display:none}.kinopult-pause--no-cover .kinopult-pause__info,.kinopult-pause--no-cover .kinopult-pause__progress,.kinopult-pause--no-cover .kinopult-pause__hint{left:8%;right:12%}',
            '@keyframes kinopult-pause-drift{0%,100%{transform:translate(-.7vw,-.5vh)}33%{transform:translate(.7vw,-.3vh)}66%{transform:translate(.2vw,.5vh)}}',
            '@media(max-aspect-ratio:4/3){.kinopult-pause__cover{left:6%;width:29%}.kinopult-pause__info,.kinopult-pause__progress,.kinopult-pause__hint{left:40%;right:6%}}',
            '@media(prefers-reduced-motion:reduce){.kinopult-pause__panel{animation:none}}',
            '@media (prefers-reduced-motion:reduce){.kinopult-card .full-start__background{transition:none!important;animation:none!important}}'
        ].join('');
        document.head.appendChild(style);
    }

    function addKinoCard(e) {
        var object = e.object;
        var movie = e.data && e.data.movie;
        if (!object || !object.activity || !movie || movie.adult) return;
        var root = object.activity.render();
        if (!root || typeof root.find !== 'function') return;
        var start = root.find('.full-start-new,.full-start').first();
        if (!start.length) return;

        if (Lampa.Storage.field('kinopult_hero') !== false) {
            start.addClass('kinopult-card');
            // The decoration may be a sibling of the start view in some releases.
            root.addClass('kinopult-card');
            var score = kinoRating(movie);
            var title = start.find('.full-start-new__title,.full-start__title').first();
            if (score && title.length && !root.find('.kinopult-rating').length) {
                var nativeRating = start.find('.rate--tmdb').first();
                // Respect the host's native rating when present; never recolor or hide it.
                if (!nativeRating.length) {
                    var badge = $('<div class="kinopult-rating"></div>');
                    badge.append($('<span></span>').text(score.source));
                    badge.append($('<strong></strong>').text(score.score));
                    if (score.count) badge.append($('<small></small>').text(score.count));
                    title.after(badge);
                }
            }
        }
        var config = window.lampa_settings && window.lampa_settings.disable_features;
        if (Lampa.Storage.field('kinopult_trailer') === false || (config && config.trailers)) return;
        var watch = start.find('.button--play').first();
        if (!watch.length || start.find('.view--kinopult-trailer').length) return;
        var native = start.find('.view--trailer.selector').first();
        if (!native.length || !native.closest('.buttons--container').length) return;
        var quick = $('<div class="full-start__button selector view--kinopult-trailer" aria-label="Трейлер">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">' +
            '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10 9 5 3-5 3z" fill="currentColor" stroke="none"/></svg>' +
            '<span>Трейлер</span></div>');
        quick.on('hover:enter', function () { native.trigger('hover:enter'); });
        watch.after(quick);
    }

    function useSeedpipeFor(active) {
        if (active && active.component === 'torrents') {
            if (active.seedpipeCardSearch === true) return true;
            if (!active.from_search) return false;
        }
        return intercepting();
    }

    function hooks() {
        Lampa.Listener.follow('full', function (e) {
            if (e.type !== 'complite' || !e.data) return;
            addSeedpipeCardButton(e.object, e.data.movie, e.link);
            addKinoCard(e);
            cardQuickResume(e);
        });
        var current = Lampa.Activity.active();
        if (current && current.component === 'full') addSeedpipeCardButton(current, current.card || current.movie);

        var original = { start: Lampa.Torrent.start, opened: Lampa.Torrent.opened, back: Lampa.Torrent.back };
        // The torrent list hands over a callback (mark the result as watched)
        // just before it starts a torrent; keep it for when Seedpipe plays.
        Lampa.Torrent.opened = function (callback) {
            openedCallback = callback;
            return original.opened.apply(this, arguments);
        };
        Lampa.Torrent.start = function (element, movie) {
            // The callback belongs to this start only, played here or by Lampa.
            var opened = openedCallback;
            openedCallback = null;
            var active = Lampa.Activity.active();
            if (!useSeedpipeFor(active)) return original.start.apply(this, arguments);
            // Lampa's own flow will not run, so its copy of the callback must not fire later.
            original.opened.call(this, false);
            var ctx = play(element && (element.MagnetUri || element.Link || element.InfoHash),
                movie || (active || {}).movie, undefined, opened);
            // Some callers (global search) set where Back returns right after starting.
            justStarted = ctx;
            setTimeout(function () { justStarted = null; }, 0);
        };
        Lampa.Torrent.back = function (callback) {
            if (justStarted && original.back) {
                justStarted.back = callback;
                return original.back.call(this, false);
            }
            if (original.back) return original.back.apply(this, arguments);
        };
        Lampa.Listener.follow('torrent', function (e) {
            if (e.type !== 'onlong' || !e.menu) return;
            // With Seedpipe's page as "My torrents", adding to it adds to Seedpipe.
            if (replacingMyTorrents() && hasPages()) {
                e.menu.forEach(function (item) {
                    if (!item || !item.tomy) return;
                    delete item.tomy;
                    item.onSelect = function () {
                        var element = e.element || {};
                        var link = element.MagnetUri || element.Link || element.InfoHash;
                        if (!link) return Lampa.Noty.show(t('seedpipe_no_link'));
                        var body = addBody(link, (Lampa.Activity.active() || {}).movie);
                        api('POST', '/api/v1/torrents', body, function () {
                            Lampa.Noty.show(t('seedpipe_added'));
                        }, function (problem) {
                            // Still resolving: the server keeps going and registers it.
                            if (problem.status === 503) Lampa.Noty.show(t('seedpipe_added'));
                            else notify(problem);
                        }, 60000);
                    };
                });
            }
            e.menu.push({
                title: t('seedpipe_prepare'),
                onSelect: function () {
                    var element = e.element || {};
                    play(element.MagnetUri || element.Link || element.InfoHash,
                        (Lampa.Activity.active() || {}).movie, undefined, undefined, true);
                }
            });
            e.menu.push({
                title: t('seedpipe_play'),
                onSelect: function () {
                    var element = e.element || {};
                    play(element.MagnetUri || element.Link || element.InfoHash, (Lampa.Activity.active() || {}).movie);
                }
            });
        });
        if (hasPages()) {
            Lampa.Component.add('seedpipe', TorrentsPage);
            Lampa.Component.add('kinopult_history', KinoHistoryPage);
        }
        placePages();
        addKinoHistoryMenu();
    }

    /**
     * Lampa names an extension only when it comes from its store or the user
     * renames it: give this plugin's own entry a name, author and description,
     * leaving anything the user set alone.
     */
    function nameSelf() {
        try {
            if (!Lampa.Plugins || typeof Lampa.Plugins.get !== 'function' ||
                typeof Lampa.Plugins.save !== 'function') return;
            var changed = false, found = 0;
            var name = 'КиноПульт · Seedpipe';
            var descr = 'КиноПульт: продолжение просмотра, серии, предзагрузка и диагностика · ' + VERSION;
            var instruction = 'Кнопка Seedpipe на карточке: поиск и запуск. «Продолжить с дивана»: сохранённая позиция; длительное OK: отметить просмотренным. В плеере доступны диагностика буфера и метки заставки. Обычные кнопки Lampa остаются без изменений.';
            var list = Lampa.Plugins.get();
            if (!Array.isArray(list)) return;
            list.forEach(function (plugin) {
                if (!plugin || typeof plugin !== 'object' || !kinoLocalExtensionUrl(plugin.url || plugin.link)) return;
                found++;
                if (!plugin.name || plugin.name === 'Seedpipe' || /^КиноПульт\s*[·—-]\s*Seedpipe$/.test(plugin.name)) {
                    if (plugin.name !== name) { plugin.name = name; changed = true; }
                }
                if (!plugin.author || plugin.author === '@seedpipe') { plugin.author = 'КиноПульт'; changed = true; }
                if (!plugin.descr || kinoLocalExtensionUrl(plugin.descr) || /^КиноПульт: продолжение просмотра, серии, предзагрузка и диагностика · /.test(plugin.descr)) {
                    if (plugin.descr !== descr) { plugin.descr = descr; changed = true; }
                }
                if ((!plugin.instruction || plugin.instruction === TEXT.seedpipe_instruction) && plugin.instruction !== instruction) {
                    plugin.instruction = instruction; changed = true;
                }
            });
            if (changed) Lampa.Plugins.save();
            return found;
        } catch (e) { /* the list stays as Lampa keeps it */ }
    }

    function kinoLocalExtensionUrl(value) {
        var bare = function (url) { return String(url || '').trim().split('?')[0].split('#')[0].replace(/^https?:\/\//i, ''); };
        var url = bare(value), loaded = bare(SCRIPT_URL);
        if (/^andrei-s96s\.github\.io\/kinopult\/(?:(?:beta|v\d+\.\d+\.\d+(?:-beta\.\d+)?)\/)?kinopult\.js$/i.test(url)) return true;
        return !!loaded && loaded === url && /\/kinopult\.js$/i.test(loaded);
    }

    function kinoDecorateExtensions(root) {
        if (!root || !root.querySelectorAll) return;
        var nodes = root.querySelectorAll('.extensions__item');
        for (var i = 0; i < nodes.length; i++) {
            var desc = nodes[i].querySelector('.extensions__item-descr');
            if (!desc || !kinoLocalExtensionUrl(desc.textContent)) continue;
            var name = nodes[i].querySelector('.extensions__item-name');
            var noName = '';
            try { noName = Lampa.Lang.translate('extensions_no_name'); } catch (_) {}
            if (name && (!name.textContent.trim() || name.textContent.trim() === noName ||
                /^(?:без названия|no name|seedpipe)$/i.test(name.textContent.trim()))) name.textContent = 'КиноПульт · Seedpipe';
            desc.title = desc.textContent;
            desc.textContent = 'КиноПульт: продолжение, серии, предзагрузка, заставка · ' + VERSION;
        }
    }

    function kinoExtensionsInit() {
        // CUB-synced entries are not present in Plugins.get(). Decorate only
        // their exact URL on the extensions screen, without a write to CUB.
        if (!Lampa.Extensions || !Lampa.Extensions.listener || !Lampa.Extensions.render) return;
        var observer;
        Lampa.Extensions.listener.follow('open', function () {
            if (observer) observer.disconnect();
            var root = Lampa.Extensions.render(true);
            if (!root || !root.querySelectorAll) return;
            kinoDecorateExtensions(root);
            if (window.MutationObserver) {
                observer = new window.MutationObserver(function () { kinoDecorateExtensions(root); });
                observer.observe(root, {childList: true, subtree: true});
            }
        });
    }

    /**
     * On an https page Lampa rewrites every http address to https before
     * using it, loopback ones included, so its Extensions screen checks
     * https://127.0.0.1:PORT/seedpipe.js and reports a plain-HTTP seedpipe on
     * this device as failing. Browsers treat loopback as secure (an https
     * page may call it over http), so loopback addresses keep http.
     */
    function keepLoopbackHttp() {
        var utils = Lampa.Utils;
        if (!utils || typeof utils.rewriteIfHTTPS !== 'function' || utils.rewriteIfHTTPS.seedpipe) return;
        var original = utils.rewriteIfHTTPS;
        var rewrite = function (url) {
            if (typeof url === 'string' && LOOPBACK.test(url)) return url;
            return original.apply(this, arguments);
        };
        rewrite.seedpipe = true;
        utils.rewriteIfHTTPS = rewrite;
    }

    // Native Lampa 3 content row: no DOM scraping or player calls while rendering.
    var kinoShelfAdded = false;
    function kinoShelfAllowed() {
        var permit = Lampa.Account && Lampa.Account.Permit;
        return !!permit && !permit.child;
    }

    function kinoShelfMark(entry, link, root) {
        var active = Lampa.Activity.active();
        if (!kinoShelfAllowed() || !active || active.component !== 'main' ||
            session && !session.cancelled) return;
        var previous = Lampa.Controller.enabled();
        var back = function () { Lampa.Controller.toggle(previous && previous.name || 'content'); };
        Lampa.Select.show({
            title: 'Продолжить с дивана',
            items: [{title: 'Назад', selected: true, action: 'back'},
                {title: 'Отметить просмотренным', action: 'finish'}],
            onBack: back,
            onSelect: function (choice) {
                back();
                if (choice.action !== 'finish') return;
                var cached = kinoLocalRead().filter(function(r){return r.torrent.info_hash === entry.info_hash && r.file.index === Number(entry.file_index);})[0];
                var scope = kinoLibraryScope();
                function mark() {
                    entry.kinopult_finished = true;
                    kinoSaveComplete(kinoCompletionId(link, entry.info_hash, entry.file_index), Date.now());
                    if (root && root.find) root.find('.kinopult-shelf-progress').text('✓ Просмотрено');
                }
                if (cached) {
                    var target = {base: server(), hash: entry.info_hash, file: Number(entry.file_index),
                        torrent: cached.torrent, completionKey: kinoCompletionId(link, entry.info_hash, entry.file_index)};
                    mark();
                    kinoManualProgress(target, cached.file, true, function () {
                        Lampa.Noty.show('Отмечено просмотренным. Карточка исчезнет после обновления подборки.');
                    }, function () { Lampa.Noty.show('Отмечено в Lampa. Seedpipe пока недоступен.'); });
                    return;
                }
                api('PUT', '/api/v1/torrents/' + entry.info_hash + '/files/' + entry.file_index + '/watched', undefined,
                    function () {
                        if (!scope || kinoSameScope(scope, kinoLibraryScope(), false)) mark();
                        Lampa.Noty.show('Отмечено просмотренным. Карточка исчезнет после обновления подборки.');
                    }, notify, 2000);
            }
        });
    }

    function kinoShelfCards(resume, torrents, offline) {
        var byHash = Object.create(null), seen = Object.create(null), marks = kinoCompletionMarks();
        if (!Array.isArray(resume) || !Array.isArray(torrents)) return [];
        torrents.forEach(function (torrent) {
            if (torrent && torrent.persisted !== false && !torrent.temporary &&
                /^[a-f0-9]{40,64}$/i.test(torrent.info_hash || '')) byHash[torrent.info_hash] = torrent;
        });
        var rows = [];
        resume.filter(function (entry) {
            return entry && byHash[entry.info_hash] && Number(entry.resume_position_ms) > 0 &&
                isFinite(Number(entry.resume_position_ms)) &&
                /^\d{1,8}$/.test(String(entry.file_index)) &&
                !kinoIsComplete(entry, cardLink(byHash[entry.info_hash].description_url), marks) &&
                Array.isArray(entry.path) && entry.path.length && typeof baseName(entry) === 'string' &&
                VIDEO.indexOf(extension(baseName(entry))) >= 0;
        }).sort(function (a, b) { return kinoResumeStamp(b) - kinoResumeStamp(a); }).some(function (entry) {
            var torrent = byHash[entry.info_hash];
            var link = cardLink(torrent.description_url);
            var movie = cardOf(torrent);
            if (!movie.title || torrent.adult === true) return false;
            var key = link && link.media === 'movie' ? kinoCompletionId(link, entry.info_hash, entry.file_index) :
                (link ? link.source.toLowerCase() + ':' + link.media + ':' + link.id : entry.info_hash);
            if (seen[key]) return false;
            seen[key] = true;
            var ep = isTv(movie) && frameEpisode({movie: movie}, {file: entry, ep: episodeOf(entry, true)});
            var duration = Number(entry.duration_ms), ms = Number(entry.resume_position_ms);
            var badge = ep ? 'С' + ep.season + ' Е' + ep.episode + ' · ' : '';
            badge += isFinite(duration) && duration > ms ? 'Осталось ' + timeLabel(duration - ms) : 'С ' + timeLabel(ms);
            if (offline) badge += ' · Локально';
            else if (entry.kinoUnavailable) badge += ' · Нет раздачи';
            var image = movie.poster_path;
            rows.push({
                title: String(movie.title),
                poster_path: image,
                params: {
                    module: Lampa.Maker.module('Card').only('Card', 'Release', 'Callback'),
                    emit: {
                        onCreate: function () {
                            var root = this.render();
                            root.addClass('kinopult-shelf-card');
                            root.append($('<div class="kinopult-shelf-progress"></div>').text(badge));
                        },
                        onlyEnter: function () {
                            var active = Lampa.Activity.active();
                            if (!kinoShelfAllowed() || !active || active.component !== 'main' ||
                                this.disabled || entry.kinopult_finished || session && !session.cancelled) return;
                            if (entry.kinoUnavailable && movie.id && Lampa.Router && Lampa.Router.call) return Lampa.Router.call('full', movie);
                            openRegistered(entry.info_hash, movie, entry.file_index, 'content', {index: entry.file_index, ms: ms});
                        },
                        onlyLong: function () {
                            if (!this.disabled && !entry.kinopult_finished) kinoShelfMark(entry, link, this.render());
                        }
                    }
                }
            });
            return rows.length >= 8;
        });
        return rows;
    }

    function addKinoShelf() {
        if (kinoShelfAdded || !Lampa.ContentRows || typeof Lampa.ContentRows.add !== 'function' ||
            !Lampa.Maker || typeof Lampa.Maker.module !== 'function') return;
        var line = Lampa.Maker.module('Line');
        if (!line || typeof line.only !== 'function') return;
        kinoShelfAdded = true;
        Lampa.ContentRows.add({
            name: 'kinopult_continue',
            title: 'Продолжить с дивана',
            index: 0,
            screen: ['main'],
            call: function () {
                return function (done) {
                    if (!kinoShelfAllowed() || !token()) { done(null); return; }
                    kinoBaseSnapshot(function (snapshot) {
                        if (!snapshot || !kinoShelfAllowed()) { done(null); return; }
                        try {
                            var cards = kinoShelfCards(snapshot.resume, snapshot.torrents, snapshot.offline);
                            done(cards.length ? {
                                title: 'Продолжить с дивана',
                                results: cards,
                                params: {module: line.only('Items', 'Create', 'Event')}
                            } : null);
                        } catch (_) { done(null); }
                    });
                };
            }
        });
    }


    // My cinema: only confirmed watch history and exact, adjacent episodes.
    function kinoCinemaGroup(link, hash) {
        if (!link) return 'hash:' + hash;
        var source = String(link.source || 'tmdb').toLowerCase();
        if (/^\d+$/.test(String(link.id)) && (source === 'tmdb' || source === 'cub')) source = 'tmdb';
        return source + ':' + link.media + ':' + link.id;
    }
    function kinoCinemaVideo(f) {
        return f && /^\d{1,8}$/.test(String(f.index)) && Array.isArray(f.path) && f.path.length &&
            VIDEO.indexOf(extension(baseName(f))) >= 0;
    }
    function kinoCinemaEpisodeRank(ep) {
        return ep && ep.season >= 1 && ep.episode >= 1 ? ep.season * 10000 + ep.episode : 0;
    }
    function kinoCinemaRows(torrents, filesByHash) {
        var groups = Object.create(null), marks = kinoCompletionMarks(), history = [], next = [];
        (torrents || []).forEach(function (torrent) {
            if (!torrent || torrent.persisted === false || torrent.temporary || torrent.adult === true ||
                !/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/i.test(torrent.info_hash || '')) return;
            var hash = torrent.info_hash, link = cardLink(torrent.description_url);
            var movie = cardOf(torrent), groupKey = kinoCinemaGroup(link, hash);
            var series = link ? link.media === 'tv' : torrent.category === 'series';
            if (!movie.title) return;
            var g = groups[groupKey] || (groups[groupKey] = {items: [], expected: 0, loaded: 0, series: series});
            g.expected++;
            var files = filesByHash[hash];
            if (!Array.isArray(files)) return;
            g.loaded++;
            var videos = files.filter(kinoCinemaVideo);
            // A multi-video movie torrent may contain extras; do not assume a
            // watched extra means the whole movie was watched.
            if (!series && videos.length !== 1) return;
            videos.forEach(function (f) {
                var ep = series ? frameEpisode({movie: movie}, {file: f, ep: episodeOf(f, true)}) : null;
                var rank = kinoCinemaEpisodeRank(ep);
                if (series && !rank) return;
                var normalized = {info_hash: hash, file_index: f.index, resume_at: f.resume_at,
                    resume_position_ms: f.resume_position_ms, duration_ms: f.duration_ms || f.resume_duration_ms};
                var seen = f.watched === true || f.resume_finished === true;
                var active = !!f.resume_in_progress && Number(f.resume_position_ms) > 0 &&
                    !kinoIsComplete(normalized, link, marks);
                var completeKey = kinoCompletionId(link, hash, f.index);
                var stamp = Math.max(kinoFileStamp(f), Number(marks[completeKey]) || 0);
                g.items.push({torrent: torrent, hash: hash, movie: movie, link: link, file: f,
                    ep: ep, rank: rank, watched: seen, active: active, stamp: stamp});
            });
        });
        var byStamp = function (a, b) {
            return b.stamp - a.stamp || Number(b.torrent.added_at || 0) - Number(a.torrent.added_at || 0);
        };
        Object.keys(groups).forEach(function (key) {
            var g = groups[key], seen = g.items.filter(function (x) { return x.watched; });
            if (!seen.length) return;
            seen.sort(g.series ? function (a, b) { return b.rank - a.rank || byStamp(a, b); } : byStamp);
            var last = seen[0];
            // A fresh rewatch belongs to Continue, not a duplicate movie in
            // history. For series history refers to a particular completed ep.
            if (g.series || !g.items.some(function (x) { return x.active; })) history.push(last);
            if (!g.series || g.loaded !== g.expected || !last.ep) return;
            var wanted = last.rank + 1;
            // Never guess a new season or skip a partially watched next ep.
            if (g.items.some(function (x) { return x.active && x.rank >= wanted; })) return;
            var candidates = g.items.filter(function (x) {
                return x.rank === wanted && x.ep.season === last.ep.season &&
                    !x.watched && !x.active && !x.file.resume_in_progress;
            });
            if (g.items.some(function (x) { return x.rank === wanted && (x.watched || x.active || x.file.resume_in_progress); })) return;
            var same = candidates.filter(function (x) { return x.hash === last.hash; });
            var choice = same.length === 1 ? same[0] : candidates.length === 1 ? candidates[0] : null;
            if (choice) { choice.stamp = last.stamp; next.push(choice); }
        });
        return {history: history.sort(byStamp).slice(0, 10), next: next.sort(byStamp).slice(0, 8)};
    }

    // One short-lived summary for Continue, Next and explicit History.
    // Movie file lists are never fetched to render the home screen.
    var kinoLibraryRevision = 0, kinoBaseCache = null, kinoBaseWaiters = null;
    var kinoCinemaCache = {}, kinoCinemaWaiters = {};
    function kinoInvalidateLibrary() {
        kinoLibraryRevision++;
        kinoBaseCache = null;
        kinoCinemaCache = {};
    }
    function kinoLibraryScope() {
        var auth = token();
        return auth && kinoShelfAllowed() ? {base: server(), auth: auth, revision: kinoLibraryRevision} : null;
    }
    function kinoSameScope(a, b, revision) {
        return !!a && !!b && a.base === b.base && a.auth === b.auth &&
            (!revision || a.revision === b.revision);
    }
    function kinoBaseSnapshot(done) {
        var scope = kinoLibraryScope();
        if (!scope) { done(null); return; }
        if (kinoBaseCache && kinoSameScope(scope, kinoBaseCache.scope, true) && Date.now() - kinoBaseCache.at < (kinoBaseCache.data.offline ? 2000 : 8000)) {
            done(kinoBaseCache.data); return;
        }
        if (kinoBaseWaiters && kinoSameScope(scope, kinoBaseWaiters.scope, true)) {
            kinoBaseWaiters.list.push(done); return;
        }
        var work = {scope: scope, list: [done]}, torrents, resume, closed = false;
        kinoBaseWaiters = work;
        var deadline = setTimeout(function () { finish(null); }, 1700);
        function finish(snapshot) {
            if (closed) return;
            closed = true;
            clearTimeout(deadline);
            if (kinoBaseWaiters === work) kinoBaseWaiters = null;
            var current = kinoLibraryScope();
            if (!kinoSameScope(scope, current, false)) snapshot = null;
            else {
                if (snapshot) kinoImportResume(snapshot.torrents, snapshot.resume);
                snapshot = kinoLocalSnapshot(snapshot);
            }
            if (snapshot && kinoSameScope(scope, current, true)) kinoBaseCache = {scope: scope, at: Date.now(), data: snapshot};
            work.list.forEach(function (cb) { try { cb(snapshot); } catch (_) {} });
        }
        function collect() {
            if (closed) return;
            if (Array.isArray(torrents) && Array.isArray(resume)) finish({torrents: torrents, resume: resume});
        }
        api('GET', '/api/v1/torrents?sort=added&order=desc&limit=500', undefined,
            function (entries) { if (!Array.isArray(entries)) return finish(null); torrents = entries; collect(); },
            function () { finish(null); }, 1400);
        api('GET', '/api/v1/resume', undefined,
            function (entries) { if (!Array.isArray(entries)) return finish(null); resume = entries; collect(); },
            function () { finish(null); }, 1400);
    }
    function kinoCinemaQueue(torrents, resume, mode) {
        var recency = Object.create(null);
        (resume || []).forEach(function (e) {
            if (e && e.info_hash) recency[e.info_hash] = Math.max(recency[e.info_hash] || 0, kinoResumeStamp(e));
        });
        return (torrents || []).filter(function (t) {
            if (!t || t.persisted === false || t.temporary || t.adult ||
                !/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/i.test(t.info_hash || '') ||
                Number(t.file_count || 0) > 2000) return false;
            if (mode === 'next') {
                var link = cardLink(t.description_url);
                if (link ? link.media !== 'tv' : t.category !== 'series') return false;
            }
            return true;
        }).sort(function (a, b) {
            return (recency[b.info_hash] || 0) - (recency[a.info_hash] || 0) ||
                Number(b.added_at || 0) - Number(a.added_at || 0);
        }).slice(0, 24);
    }
    function kinoCinemaLoad(mode, done) {
        var scope = kinoLibraryScope();
        if (!scope || (mode !== 'next' && mode !== 'history')) { done({history: [], next: []}); return; }
        var cache = kinoCinemaCache[mode], inflight = kinoCinemaWaiters[mode];
        if (cache && kinoSameScope(scope, cache.scope, true) && Date.now() - cache.at < 8000) {
            done(cache.rows); return;
        }
        if (inflight && kinoSameScope(scope, inflight.scope, true)) { inflight.list.push(done); return; }
        var work = {scope: scope, list: [done]}, snapshot, files = Object.create(null), closed = false;
        kinoCinemaWaiters[mode] = work;
        var deadline = setTimeout(finish, 4200);
        function finish() {
            if (closed) return;
            closed = true;
            clearTimeout(deadline);
            if (kinoCinemaWaiters[mode] === work) delete kinoCinemaWaiters[mode];
            var rows = {history: [], next: []}, current = kinoLibraryScope();
            if (snapshot && kinoSameScope(scope, current, false)) {
                try {
                    rows = snapshot.offline ? {history: [], next: []} : kinoCinemaRows(snapshot.remoteTorrents, files);
                    if (mode === 'history') {
                        var remoteRows = rows.history, groups = Object.create(null);
                        remoteRows.concat(kinoLocalHistory()).forEach(function (row) {
                            var key = kinoCinemaGroup(row.link, row.hash);
                            if (!groups[key] || row.stamp > groups[key].stamp) groups[key] = row;
                        });
                        var active = Object.create(null);
                        kinoLocalRead().forEach(function(r) {
                            if (r.file.resume_in_progress) {
                                var key = kinoCinemaGroup(cardLink(r.torrent.description_url), r.torrent.info_hash);
                                active[key] = Math.max(active[key] || 0, r.file.resume_at);
                            }
                        });
                        rows.history = Object.keys(groups).filter(function(k){return groups[k].ep || !(active[k] > groups[k].stamp);})
                            .map(function(k){return groups[k];}).sort(function(a,b){return b.stamp-a.stamp;}).slice(0,50);
                    }
                } catch (_) {}
                if (kinoSameScope(scope, current, true)) kinoCinemaCache[mode] = {scope: scope, at: Date.now(), rows: rows};
            }
            work.list.forEach(function (cb) { try { cb(rows); } catch (_) {} });
        }
        kinoBaseSnapshot(function (data) {
            if (closed) return;
            if (!data || !kinoSameScope(scope, kinoLibraryScope(), false)) return finish();
            snapshot = data;
            if (data.offline) return finish();
            var queue = kinoCinemaQueue(data.remoteTorrents, data.resume, mode), running = 0, pos = 0;
            function pump() {
                if (closed) return;
                if (!kinoSameScope(scope, kinoLibraryScope(), false)) return finish();
                if (pos >= queue.length && !running) return finish();
                while (running < 3 && pos < queue.length && !closed) {
                    (function (t) {
                        running++;
                        var completed = false;
                        function settle(value) {
                            if (completed || closed) return;
                            completed = true;
                            if (Array.isArray(value) && kinoSameScope(scope, kinoLibraryScope(), false)) {
                                kinoImportFiles(t, value);
                                files[t.info_hash] = kinoLocalOverlay(t.info_hash, value);
                            }
                            running--; pump();
                        }
                        api('GET', '/api/v1/torrents/' + t.info_hash + '/files', undefined,
                            settle, function () { settle(null); }, 1500);
                    })(queue[pos++]);
                }
            }
            pump();
        });
    }

    function kinoCinemaCard(row, mode) {
        var movie = row.movie, seriesLabel = row.ep ? 'С' + row.ep.season + ' Е' + row.ep.episode : '';
        var label = mode === 'next' ? '▶ Следующая · ' + seriesLabel : '✓ Просмотрено' + (seriesLabel ? ' · ' + seriesLabel : '');
        return {title: String(movie.title), poster_path: movie.poster_path, img: movie.img, poster: movie.poster,
            params: {module: Lampa.Maker.module('Card').only('Card', 'Release', 'Callback'), emit: {
                onCreate: function () {
                    this.render().addClass('kinopult-shelf-card').append($('<div class="kinopult-shelf-progress"></div>').text(label));
                },
                onlyEnter: function () {
                    var active = Lampa.Activity.active();
                    if (!kinoShelfAllowed() || !active || this.disabled || session && !session.cancelled) return;
                    if (mode === 'next' && active.component !== 'main' ||
                        mode === 'history' && active.component !== 'kinopult_history') return;
                    if (mode === 'next') {
                        // A fresh file check in showFiles revalidates this exact
                        // adjacent episode; the normal explicit OK is required.
                        openRegistered(row.hash, movie, row.file.index, 'content', {index: row.file.index, next: true});
                    } else if (movie.id && Lampa.Router && Lampa.Router.call) {
                        Lampa.Router.call('full', movie);
                    } else openRegistered(row.hash, movie, row.file.index, 'content');
                }
            }}};
    }
    function addKinoCinemaRows() {
        if (!kinoShelfAdded) return;
        var line = Lampa.Maker.module('Line');
        [{name: 'kinopult_next', title: 'Следующая серия', mode: 'next', index: 1}].forEach(function (row) {
            Lampa.ContentRows.add({name: row.name, title: row.title, index: row.index, screen: ['main'],
                call: function () {
                    return function (done) {
                        if (!kinoShelfAllowed() || !token()) { done(null); return; }
                        kinoCinemaLoad('next', function (rows) {
                            try {
                                var cards = kinoShelfAllowed() ? rows[row.mode].map(function (x) { return kinoCinemaCard(x, row.mode); }) : [];
                                done(cards.length ? {title: row.title, results: cards, params: {module: line.only('Items', 'Create', 'Event')}} : null);
                            } catch (_) { done(null); }
                        });
                    };
                }
            });
        });
    }

    // History is explicitly opened from the side menu, never a home row.
    function KinoHistoryPage(object) {
        var page = Lampa.Maker.make('Category', object), closed = false;
        page.use({
            onCreate: function () {
                var self = this;
                if (!kinoShelfAllowed() || !token()) { self.empty(); return; }
                kinoCinemaLoad('history', function (rows) {
                    if (closed) return;
                    try {
                        var cards = kinoShelfAllowed() ? rows.history.map(function (x) { return kinoCinemaCard(x, 'history'); }) : [];
                        if (cards.length) self.build({results: cards});
                        else self.empty();
                    } catch (_) { self.empty(); }
                });
            },
            onDestroy: function () { closed = true; },
            onInstance: function (item, data) {
                item.use({onFocus: function () {
                    Lampa.Background.change(Lampa.Utils.cardImgBackground(data));
                }});
            }
        });
        return page;
    }

    var kinoHistoryButton = null;
    function addKinoHistoryMenu() {
        if (kinoHistoryButton || !Lampa.Menu || typeof Lampa.Menu.addButton !== 'function') return;
        var icon = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="12" cy="12" r="8.8"/><path d="M12 6.5v6l4 2.5"/><path d="M4 5v4h4"/></svg>';
        kinoHistoryButton = Lampa.Menu.addButton(icon, 'История просмотра', function () {
            if (!kinoShelfAllowed() || !token()) return;
            if (hasPages() && Lampa.Router && Lampa.Router.call) {
                Lampa.Router.call('kinopult_history', {title: 'История просмотра'});
                return;
            }
            var enabled = Lampa.Controller.enabled();
            kinoCinemaLoad('history', function (rows) {
                if (!kinoShelfAllowed()) return;
                var back = function () { Lampa.Controller.toggle(enabled && enabled.name || 'menu'); };
                if (!rows.history.length) { Lampa.Noty.show('История пока пуста'); return; }
                Lampa.Select.show({title: 'История просмотра', items: rows.history.map(function (x) {
                    return {title: escapeHtml(x.movie.title + (x.ep ? ' · С' + x.ep.season + ' Е' + x.ep.episode : '')), row: x};
                }), onBack: back, onSelect: function (x) {
                    back();
                    if (x.row.movie.id && Lampa.Router && Lampa.Router.call) Lampa.Router.call('full', x.row.movie);
                    else openRegistered(x.row.hash, x.row.movie, x.row.file.index, enabled && enabled.name || 'menu');
                }});
            });
        }).attr('data-action', 'kinopult_history').addClass('kinopult-history-menu');
    }

    // Pause screensaver: reuse Lampa's timer, keyboard dismissal and lifecycle.
    function kinoPauseEligible(data, video) {
        return !!(data && data.torrent_hash && /^\d+$/.test(String(data.seedpipe_file_index)) && video &&
            video.paused === true && !video.ended && !video.seeking && isFinite(video.duration) &&
            video.duration > 1 && isFinite(video.currentTime) && video.currentTime >= 0 && video.currentTime < video.duration);
    }
    function KinoPauseSaver(params) {
        this.params = params || {};
        this.html = null;
        this.timer = null;
    }
    function kinoCleanEpisodeTitle(value) {
        return String(value || '').replace(/^\s*\d{1,4}\s*\/\s*\d{1,4}\s*[.:\-–—]?\s*/, '')
            .replace(/^\s*\d{1,4}\s*[.:\-–—]\s*/, '').trim();
    }
    KinoPauseSaver.prototype.create = function () {
        var p = this.params, movie = p.movie || {}, poster = kinoBufferPosterSources(movie);
        var root = $('<div class="kinopult-pause kinopult-pause--no-cover"><div class="kinopult-pause__panel"><div class="kinopult-pause__tag"><b>Ⅱ</b>Пауза · КиноПульт</div><div class="kinopult-pause__clock"></div><div class="kinopult-pause__cover"></div><div class="kinopult-pause__info"><div class="kinopult-pause__title"></div><div class="kinopult-pause__episode"></div><div class="kinopult-pause__episode-title"></div></div><div class="kinopult-pause__progress"><div class="kinopult-pause__times"><span class="kinopult-pause__time"></span><span class="kinopult-pause__remaining"></span></div><div class="kinopult-pause__track"><div></div></div></div><div class="kinopult-pause__hint">Нажми любую кнопку, чтобы вернуться к просмотру</div></div></div>');
        this.html = root;
        root.find('.kinopult-pause__title').text(String(movie.title || movie.name || p.title || 'КиноПульт'));
        root.find('.kinopult-pause__episode').text(String(p.episode || ''));
        root.find('.kinopult-pause__episode-title').text(String(p.episodeTitle || ''));
        var pct = p.duration > 0 ? Math.max(0, Math.min(100, p.position / p.duration * 100)) : 0;
        root.find('.kinopult-pause__track > div').css('width', pct + '%');
        root.find('.kinopult-pause__time').text(timeLabel(p.position * 1000) + ' / ' + timeLabel(p.duration * 1000));
        root.find('.kinopult-pause__remaining').text('Осталось ' + timeLabel(Math.max(0, p.duration - p.position) * 1000) + ' · ' + Math.floor(pct) + '%');
        if (poster.length) {
            var img = $('<img alt="">'), at = 0;
            img.on('load', function () { root.removeClass('kinopult-pause--no-cover'); });
            img.on('error', function () {
                if (++at < poster.length) img.attr('src', poster[at]);
                else { img.remove(); root.addClass('kinopult-pause--no-cover'); }
            });
            root.find('.kinopult-pause__cover').append(img);
            img.attr('src', poster[at]);
        }
        var clock = function () {
            var now = new Date();
            root.find('.kinopult-pause__clock').text(('0' + now.getHours()).slice(-2) + ':' + ('0' + now.getMinutes()).slice(-2));
        };
        clock();
        this.timer = setInterval(clock, 15000);
    };
    KinoPauseSaver.prototype.render = function () { return this.html; };
    KinoPauseSaver.prototype.destroy = function () {
        if (this.timer) clearInterval(this.timer);
        this.timer = null;
        if (this.html) this.html.remove();
        this.html = null;
    };
    var kinoPauseMediaBinding = null;
    function kinoCurrentPause() {
        try {
            var player = Lampa.Player, data = player && player.playdata && player.playdata();
            if (!data || !data.torrent_hash) return null;
            var binding = kinoPauseMediaBinding, video;
            if (binding && binding.hash === data.torrent_hash &&
                binding.file === Number(data.seedpipe_file_index)) video = binding.video;
            else {
                var root = player.render && player.render();
                video = root && root.find('video.player-video__video')[0];
            }
            // Most calls are native timeupdate during playback. The property
            // check is cheap; only a real pause needs exact URL validation.
            if (!kinoPauseEligible(data, video)) return null;
            return kinoDiagVideo(data) === video ? {data: data, video: video} : null;
        } catch (_) { return null; }
    }
    function kinoPauseTimerInit(saver) {
        if (!saver || typeof saver.resetTimer !== 'function' || saver.resetTimer.kinopult) return;
        var nativeReset = saver.resetTimer;
        var customEnabled = function () {
            return Lampa.Storage.field('kinopult_pause_saver') !== false && !!Lampa.Storage.field('screensaver');
        };
        var wrappedReset = function () {
            // Native behavior, including global setting and interaction
            // timestamps, is the starting point on every reset.
            var result = nativeReset.apply(this, arguments);
            if (this !== saver || !this.enabled || this.worked || !customEnabled()) return result;
            var pause = kinoCurrentPause();
            if (!pause) return result;
            clearTimeout(this.timer);
            var self = this;
            this.timer = setTimeout(function () {
                if (self.worked || !self.enabled || !customEnabled()) return;
                var now = kinoCurrentPause();
                if (now && now.video === pause.video &&
                    now.data.torrent_hash === pause.data.torrent_hash &&
                    Number(now.data.seedpipe_file_index) === Number(pause.data.seedpipe_file_index)) {
                    self.show();
                } else self.resetTimer();
            }, 60000);
            return result;
        };
        wrappedReset.kinopult = true;
        saver.resetTimer = wrappedReset;
        // Some TVs don't send a final timeupdate after pausing. Reset once
        // on the native video pause/play events, and detach on player close.
        var player = Lampa.Player, video = null;
        var reset = function () { saver.resetTimer(); };
        var detach = function () {
            if (video && video.removeEventListener) {
                video.removeEventListener('pause', reset);
                video.removeEventListener('play', reset);
                video.removeEventListener('ended', reset);
            }
            video = null;
            kinoPauseMediaBinding = null;
        };
        if (player && player.listener && player.listener.follow && player.render) {
            player.listener.follow('start', detach);
            player.listener.follow('destroy', function () { detach(); nativeReset.call(saver); });
            player.listener.follow('ready', function (data) {
                detach();
                if (!data || !data.torrent_hash || !/^\d+$/.test(String(data.seedpipe_file_index))) return;
                var root = player.render(), v = root && root.find('video')[0];
                if (v && v.addEventListener) {
                    video = v;
                    kinoPauseMediaBinding = {hash: data.torrent_hash, file: Number(data.seedpipe_file_index), video: v};
                    video.addEventListener('pause', reset);
                    video.addEventListener('play', reset);
                    video.addEventListener('ended', reset);
                }
            });
        }
    }

    function kinoPauseInit() {
        var saver = Lampa.Screensaver;
        if (!saver || !saver.class_list || typeof saver.show !== 'function' || saver.show.kinopult) return;
        saver.class_list.kinopult_pause = KinoPauseSaver;
        var original = saver.show;
        var wrapped = function (type, params) {
            // Explicit previews and the idle home screen stay entirely native.
            if (typeof type === 'undefined' && Lampa.Storage.field('kinopult_pause_saver') !== false) {
                try {
                    var player = Lampa.Player, data = player && player.playdata && player.playdata();
                    var video = data && kinoDiagVideo(data);
                    if (kinoPauseEligible(data, video)) {
                        var ep = data.season && data.episode ? 'Сезон ' + data.season + ' · Серия ' + data.episode : '';
                        return original.call(this, 'kinopult_pause', {
                            movie: data.card, title: data.title, episode: ep,
                            episodeTitle: ep ? kinoCleanEpisodeTitle(data.title) : '',
                            position: video.currentTime, duration: video.duration
                        });
                    }
                } catch (_) {
                    // If a TV cannot create the custom DOM, clean up only our
                    // instance and let the built-in saver run.
                    try {
                        if (this.screensaver instanceof KinoPauseSaver) {
                            this.screensaver.destroy();
                            this.screensaver = false;
                        }
                    } catch (__) {}
                }
            }
            return original.apply(this, arguments);
        };
        wrapped.kinopult = true;
        saver.show = wrapped;
        kinoPauseTimerInit(saver);
    }

    // KinoPult intro editor: exact file marks, on this device only.
    function followKinoIntro() {
        var player = Lampa.Player, ctrl = Lampa.Controller, select = Lampa.Select;
        if (!player || !player.listener || !player.listener.follow || !player.playdata ||
            !player.render || !select || !select.show || !ctrl || !ctrl.enabled || !ctrl.toggle) return;
        var storageKey = 'kinopult_intro_marks_v1';
        var active = null;
        var draft = null;
        var button = null;
        var media = null;
        var savedMark = null;
        var srcValue = null, srcIdentity = null;
        var events = ['timeupdate', 'loadedmetadata', 'durationchange', 'emptied'];
        function reset() {
            if (media) events.forEach(function (e) { media.removeEventListener(e, paint); });
            if (button) button.remove();
            media = button = active = draft = savedMark = srcValue = srcIdentity = null;
        }
        function finite(n) { return typeof n === 'number' && isFinite(n); }
        function valid(s, e, d) { return finite(s) && finite(e) && finite(d) && s >= 0 && e >= s + 1 && e < d; }
        function readMarks() {
            try {
                var obj = JSON.parse(window.localStorage.getItem(storageKey) || '{}');
                return obj && typeof obj === 'object' && !Array.isArray(obj) ? obj : {};
            } catch (_) { return {}; }
        }
        function updateMark(key, mark) {
            try {
                var all = readMarks();
                if (mark) all[key] = mark;
                else delete all[key];
                var limited = {};
                Object.keys(all).filter(function (id) {
                    return /^(?:[a-f0-9]{40}|[a-f0-9]{64}):\d+$/.test(id) && all[id] && finite(all[id].saved);
                }).sort(function (a, b) { return all[b].saved - all[a].saved; }).slice(0, 300)
                  .forEach(function (id) { limited[id] = all[id]; });
                window.localStorage.setItem(storageKey, JSON.stringify(limited));
                return true;
            } catch (_) { return false; }
        }
        function source(src) {
            // Ignore credentials and ensure a synthetic or remuxed source is never treated as original.
            var uri = document.createElement('a');
            uri.href = src;
            return /^https?:$/.test(uri.protocol) && uri.host &&
                /^\//.test(uri.pathname) && uri.protocol + '//' + uri.host + uri.pathname;
        }
        function current(session) {
            if (!session || !media || active !== session || player.playdata() !== session.data) return null;
            var now = media.currentTime, duration = media.duration;
            if (media.currentSrc !== srcValue) {
                srcValue = media.currentSrc;
                srcIdentity = srcValue && source(srcValue);
            }
            if (!srcValue || srcIdentity !== session.src ||
                !finite(now) || !finite(duration) || duration <= 1 || now < 0 || now >= duration) return null;
            return { now: now, duration: duration };
        }
        function exactChapter(duration) {
            var tracks = media.textTracks || [], result = null;
            for (var i = 0; i < tracks.length; i++) {
                if (tracks[i].kind !== 'chapters' || !tracks[i].cues) continue;
                for (var j = 0; j < tracks[i].cues.length; j++) {
                    var cue = tracks[i].cues[j];
                    if (!/^(?:intro|opening|opening credits|op|заставка|вступительная заставка|опенинг)$/i.test(String(cue.text || '').trim())) continue;
                    if (!valid(cue.startTime, cue.endTime, duration)) continue;
                    if (result && (result.start !== cue.startTime || result.end !== cue.endTime)) return null;
                    result = { start: cue.startTime, end: cue.endTime };
                }
            }
            return result;
        }
        function match(session, sample) {
            var saved = savedMark;
            if (saved && finite(saved.duration) && Math.abs(sample.duration - saved.duration) <= 0.25 &&
                valid(saved.start, saved.end, sample.duration)) return saved;
            return exactChapter(sample.duration);
        }
        function available(mark, sample) {
            if (!mark || sample.now < mark.start || sample.now >= mark.end - 0.2 || media.seeking) return false;
            var ranges = media.seekable;
            for (var i = 0; ranges && i < ranges.length; i++) {
                if (ranges.start(i) <= mark.end && mark.end < ranges.end(i)) return true;
            }
            return false;
        }
        function clock(sec) {
            var s = Math.floor(sec);
            return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2);
        }
        function readAndMatch(session) {
            var sample = current(session);
            if (!sample) return null;
            var mark = match(session, sample);
            return { sample: sample, mark: mark, canSkip: available(mark, sample) };
        }
        var painted = null;
        function paint() {
            if (!button) return;
            var state = readAndMatch(active);
            var label = state && state.canSkip ? 'Пропустить заставку' : 'Заставка';
            if (label !== painted) {
                painted = label;
                button.attr('title', label).attr('aria-label', label);
                // Keep the width of the controls fixed on TVs.
                button.find('.kino-intro-dot').toggleClass('hide', label === 'Заставка');
            }
        }
        function menu(session) {
            var original = readAndMatch(session);
            if (!original) return;
            var previous = ctrl.enabled();
            var returnToPanel = function () {
                if (active === session) ctrl.toggle(previous && previous.name || 'player_panel');
            };
            var items = [];
            var pos = original.sample.now;
            var end = original.sample.duration;
            if (original.canSkip) items.push({ title: 'Пропустить заставку', selected: true, action: 'skip' });
            items.push({ title: 'Отметить начало · ' + clock(pos), action: 'start' });
            if (draft && valid(draft.time, pos, end)) items.push({ title: 'Отметить конец · ' + clock(pos), action: 'end' });
            if (savedMark) items.push({ title: 'Сбросить мои метки', action: 'clear' });
            items.push({ title: 'Назад', selected: !original.canSkip, action: 'back' });
            select.show({
                title: original.mark ? 'Заставка · ' + clock(original.mark.start) + ' – ' + clock(original.mark.end) : 'Заставка · отметки для этого файла',
                items: items, onBack: returnToPanel, onSelect: function (row) {
                    var state = readAndMatch(session);
                    if (!state) { returnToPanel(); return; }
                    if (row.action === 'skip' && original.canSkip && state.canSkip &&
                        original.mark.start === state.mark.start && original.mark.end === state.mark.end) {
                        try { media.currentTime = state.mark.end; } catch (_) {}
                    }
                    if (row.action === 'start') {
                        draft = { time: pos };
                        Lampa.Noty.show('Начало отмечено. Открой «Заставка» в конце и отметь конец.');
                    }
                    if (row.action === 'end' && draft && valid(draft.time, pos, end)) {
                        var mark = { start: draft.time, end: pos, duration: end, saved: Date.now() };
                        if (updateMark(session.key, mark)) {
                            savedMark = mark;
                            draft = null;
                            Lampa.Noty.show('Метки сохранены на этом устройстве');
                        } else Lampa.Noty.show('Не удалось сохранить метки на этом устройстве');
                    }
                    if (row.action === 'clear') {
                        if (updateMark(session.key, null)) savedMark = draft = null;
                        else Lampa.Noty.show('Не удалось сбросить метки');
                    }
                    paint();
                    returnToPanel();
                }
            });
        }
        player.listener.follow('start', reset);
        player.listener.follow('destroy', reset);
        player.listener.follow('ready', function (data) {
            reset();
            var hash = data && data.torrent_hash;
            var index = data && data.seedpipe_file_index;
            if (typeof hash !== 'string' || !/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(hash) ||
                !finite(index) || index < 0 || Math.floor(index) !== index || typeof data.url !== 'string') return;
            var src = source(data.url), root = player.render();
            if (!src || !root || typeof root.find !== 'function') return;
            var settings = root.find('.player-panel__settings').first();
            var video = root.find('video').first()[0];
            if (!settings.length || !video || !video.addEventListener) return;
            active = { key: hash + ':' + index, src: src, data: data };
            media = video;
            savedMark = readMarks()[active.key];
            var session = active;
            button = $('<div class="player-panel__button button selector kino-intro-control" role="button" style="position:relative"><span aria-hidden="true">⏭</span><span aria-hidden="true" class="kino-intro-dot hide" style="position:absolute;top:.18em;right:.18em;width:.34em;height:.34em;background:#7fa88e;border-radius:50%"></span></div>');
            painted = null;
            button.on('hover:enter', function () { menu(session); });
            settings.before(button);
            events.forEach(function (e) { media.addEventListener(e, paint); });
            paint();
        });
    }



    function init() {
        if (typeof Lampa === 'undefined' || !Lampa.SettingsApi || !Lampa.SettingsApi.addComponent ||
            !Lampa.SettingsApi.addParam || !Lampa.Storage || !Lampa.Listener || !Lampa.Listener.follow ||
            !Lampa.Component || !Lampa.Menu || !Lampa.Torrent || !Lampa.Torrent.start ||
            !Lampa.Timeline || !Lampa.Timeline.listener || !Lampa.Player || !Lampa.Player.listener) {
            try { if (Lampa.Noty) Lampa.Noty.show('KinoPult: эта сборка Lampa не поддерживается.'); } catch (_) {}
            return;
        }
        addKinoStyle();
        keepLoopbackHttp();
        if (!nameSelf()) setTimeout(nameSelf, 1500);
        kinoExtensionsInit();
        settings();
        addKinoShelf();
        addKinoCinemaRows();
        kinoPauseInit();
        hooks();
        followTimeline();
        kinoDiagInit();
        followKinoIntro();
    }

    if (window.appready) init();
    else if (typeof Lampa !== 'undefined' && Lampa.Listener && Lampa.Listener.follow) {
        Lampa.Listener.follow('app', function (e) {
            if (e.type === 'ready') init();
        });
    }
})();
