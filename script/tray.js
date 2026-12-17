// Windows 11 style system tray: hidden icons, language, quick settings (Wi-Fi, volume,
// brightness, battery) and the clock/calendar. Every item opens a flyout above the taskbar.
(function () {
    var cfg = window.sysConfig || {};
    function save(key, val) { window.updateSysSetting ? window.updateSysSetting(key, val) : (cfg[key] = val); }
    if (cfg.volume === undefined) cfg.volume = 100;
    if (cfg.brightness === undefined) cfg.brightness = 100;

    // ---------- Tray markup (renderUI calls trayHTML()) ----------
    window.trayHTML = function () {
        return '<div class="tb-tray">' +
            '<span class="tb-tray-btn" id="tb-btn-hidden" title="Show hidden icons" onclick="toggleTrayFlyout(\'hidden\', event)"><i class="fas fa-chevron-up"></i></span>' +
            '<span class="tb-tray-btn" id="tb-btn-people" title="Who\'s online" onclick="toggleTrayFlyout(\'people\', event)"><i class="fas fa-users"></i><span id="tb-people-n"></span></span>' +
            '<span class="tb-tray-btn tb-lang" id="tb-btn-lang" title="Input language" onclick="toggleTrayFlyout(\'lang\', event)"><span id="tb-lang-1"></span><span id="tb-lang-2"></span></span>' +
            '<span class="tb-tray-btn" id="tb-btn-quick" title="Quick settings" onclick="toggleTrayFlyout(\'quick\', event)"><i id="tb-ico-net" class="fas fa-wifi"></i><i id="tb-ico-vol" class="fas fa-volume-high"></i><i id="tb-ico-bat" class="fas fa-battery-three-quarters"></i></span>' +
            '<span class="tb-tray-btn tb-clock" id="tb-btn-cal" title="Calendar" onclick="toggleTrayFlyout(\'cal\', event)"><span id="tb-time"></span><span id="tb-date"></span></span>' +
            '</div>';
    };
    window.refreshTray = function () { updateLangLabel(); updateNetIcon(); updateVolIcon(); updateBatIcon(); if (window.updateTaskbarClock) updateTaskbarClock(); };

    // ---------- Flyout plumbing ----------
    var fly = null, flyType = null;
    function flyEl() {
        if (!fly) {
            fly = document.createElement('div');
            fly.id = 'tb-fly';
            fly.addEventListener('click', function (e) { e.stopPropagation(); });
            fly.addEventListener('mousedown', function (e) { e.stopPropagation(); });
            document.body.appendChild(fly);
        }
        return fly;
    }
    window.closeTrayFlyout = function () {
        if (!fly) return;
        fly.classList.remove('open');
        flyType = null;
        clearInterval(calTimer);
        document.querySelectorAll('.tb-tray-btn.on').forEach(function (b) { b.classList.remove('on'); });
    };
    window.toggleTrayFlyout = function (type, e) {
        if (e) e.stopPropagation();
        if (flyType === type) return closeTrayFlyout();
        closeTrayFlyout();
        var f = flyEl();
        f.className = 'tb-fly-' + type;
        f.innerHTML = RENDER[type]();
        flyType = type;
        var btn = document.getElementById('tb-btn-' + type);
        if (btn) btn.classList.add('on');
        if (AFTER[type]) AFTER[type]();
        // Small flyouts sit centered over their button; the big ones hug the right edge (like Windows).
        f.style.left = ''; f.style.right = '';
        if (btn && (type === 'hidden' || type === 'lang')) {
            var r = btn.getBoundingClientRect(), fw = f.offsetWidth;
            f.style.right = 'auto';
            f.style.left = Math.max(12, Math.min(innerWidth - fw - 12, r.left + r.width / 2 - fw / 2)) + 'px';
        }
        requestAnimationFrame(function () { f.classList.add('open'); });
    };
    document.addEventListener('click', function (e) {
        if (flyType && !e.target.closest('.tb-tray')) closeTrayFlyout();
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeTrayFlyout(); });

    // ---------- Hidden icons ----------
    function fpsShown() { var f = document.getElementById('fps-counter'); return f && f.style.display !== 'none'; }
    if (cfg.hideFps) { var f0 = document.getElementById('fps-counter'); if (f0) f0.style.display = 'none'; }
    var RENDER = {}, AFTER = {};
    // Other files add their own flyouts (online.js: who's online).
    window.trayRegister = function (type, render, after) { RENDER[type] = render; if (after) AFTER[type] = after; };
    window.trayRerender = function (type) { if (flyType === type) { flyEl().innerHTML = RENDER[type](); if (AFTER[type]) AFTER[type](); } };
    RENDER.hidden = function () {
        var items = [
            ['fa-gauge-high', fpsShown() ? 'Hide FPS counter' : 'Show FPS counter', 'trayAction(\'fps\')'],
            ['fa-gear', 'Settings', 'trayAction(\'settings\')'],
            ['fa-image', 'Wallpapers', 'trayAction(\'walls\')'],
            ['fa-bag-shopping', 'Nebula Store', 'trayAction(\'store\')'],
            ['fa-globe', 'Nebula Proxy', 'trayAction(\'proxy\')'],
            ['fa-graduation-cap', 'Tutorial', 'trayAction(\'tutorial\')'],
            ['fa-lock', 'Lock', 'trayAction(\'lock\')']
        ];
        return '<div class="tbf-grid">' + items.map(function (it) {
            return '<button class="tbf-ico" title="' + it[1] + '" onclick="' + it[2] + '"><i class="fas ' + it[0] + '"></i></button>';
        }).join('') + '</div>';
    };
    window.trayAction = function (a) {
        closeTrayFlyout();
        if (a === 'fps') {
            var f = document.getElementById('fps-counter');
            var hide = fpsShown();
            if (f) f.style.display = hide ? 'none' : '';
            save('hideFps', hide);
        } else if (a === 'tutorial') {
            if (window.startTutorial) startTutorial();
        } else if (a === 'lock') {
            var scr = document.getElementById('lock-screen');
            window.isDesktopActive = false;
            scr.classList.remove('slide-up');
            scr.classList.add('active');
            var bv = document.getElementById('bg-video'); if (bv) bv.pause();
            var lv = document.getElementById('lock-video'); if (lv && lv.style.display !== 'none') lv.play().catch(function () {});
            if (window.updateClock) updateClock();
        } else if (window.APPS && APPS[a]) {
            toggleApp(a);
        }
    };

    // ---------- Language ----------
    var LANG3 = {en: 'ENG', es: 'ESP', fr: 'FRA', de: 'DEU', it: 'ITA', pt: 'POR', nl: 'NLD', ru: 'RUS', ja: 'JPN', zh: 'CHI', ko: 'KOR', ar: 'ARA', hi: 'HIN', pl: 'POL', tr: 'TUR', vi: 'VIE', sv: 'SWE', uk: 'UKR'};
    function langs() {
        var l = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'en-US']).slice();
        if (l.indexOf('en-US') < 0) l.push('en-US');
        return l.filter(function (x, i) { return l.indexOf(x) === i; });
    }
    function curLang() { return cfg.trayLang && langs().indexOf(cfg.trayLang) >= 0 ? cfg.trayLang : langs()[0]; }
    function langParts(tag) {
        var p = tag.split('-');
        return [LANG3[p[0].toLowerCase()] || p[0].toUpperCase().slice(0, 3), (p[1] || p[0]).toUpperCase().slice(0, 3)];
    }
    function langName(tag) {
        try { return new Intl.DisplayNames([tag], {type: 'language'}).of(tag); } catch (e) { return tag; }
    }
    function updateLangLabel() {
        var a = document.getElementById('tb-lang-1'), b = document.getElementById('tb-lang-2');
        if (!a) return;
        var p = langParts(curLang());
        a.textContent = p[0]; b.textContent = p[1];
    }
    RENDER.lang = function () {
        var cur = curLang();
        return '<div class="tbf-title">Keyboard layout</div>' + langs().map(function (t) {
            var p = langParts(t);
            return '<button class="tbf-row' + (t === cur ? ' sel' : '') + '" onclick="setTrayLang(\'' + t + '\')"><span class="tbf-badge">' + p[0] + '</span><span><b>' + langName(t) + '</b><small>' + t + ' keyboard</small></span></button>';
        }).join('');
    };
    window.setTrayLang = function (t) { save('trayLang', t); updateLangLabel(); closeTrayFlyout(); };

    // ---------- Network ----------
    function updateNetIcon() {
        var i = document.getElementById('tb-ico-net');
        if (!i) return;
        i.className = navigator.onLine ? 'fas fa-wifi' : 'fas fa-wifi tb-off';
        i.title = navigator.onLine ? 'Connected' : 'No internet';
    }
    window.addEventListener('online', function () { updateNetIcon(); if (flyType === 'quick') toggleTrayFlyout('quick'); });
    window.addEventListener('offline', function () { updateNetIcon(); if (flyType === 'quick') toggleTrayFlyout('quick'); });
    function netText() {
        if (!navigator.onLine) return 'Not connected';
        var c = navigator.connection;
        if (c && c.downlink) return 'Connected · ' + c.downlink + ' Mbps' + (c.effectiveType ? ' (' + c.effectiveType.toUpperCase() + ')' : '');
        return 'Connected';
    }

    // ---------- Volume (master volume for every video/audio in Nebula and its apps) ----------
    function eachWindow(w, fn, depth) {
        try { fn(w); } catch (e) { return; }
        if ((depth || 0) > 5) return;
        try { for (var i = 0; i < w.frames.length; i++) eachWindow(w.frames[i], fn, (depth || 0) + 1); } catch (e) {}
    }
    function applyTo(el) {
        if (el.id === 'bg-video' || el.id === 'lock-video') return;
        try {
            el.volume = cfg.volume / 100;
            if (cfg.muted) { if (!el.muted) { el.muted = true; el.__nebMuted = true; } }
            else if (el.__nebMuted) { el.muted = false; el.__nebMuted = false; }
        } catch (e) {}
    }
    function hook(w) {
        var P = w.HTMLMediaElement && w.HTMLMediaElement.prototype;
        if (P && !P.__nebVolHook) {
            var realPlay = P.play;
            P.play = function () { applyTo(this); return realPlay.apply(this, arguments); };
            P.__nebVolHook = true;
        }
        w.document.querySelectorAll('video, audio').forEach(applyTo);
    }
    function applyVolume() { eachWindow(window, hook); updateVolIcon(); }
    // New app windows: hook their media once they load.
    setInterval(function () { eachWindow(window, function (w) { var P = w.HTMLMediaElement && w.HTMLMediaElement.prototype; if (P && !P.__nebVolHook) hook(w); }); }, 2000);
    function volIcon() {
        if (cfg.muted || cfg.volume == 0) return 'fa-volume-xmark';
        return cfg.volume < 34 ? 'fa-volume-off' : cfg.volume < 67 ? 'fa-volume-low' : 'fa-volume-high';
    }
    function updateVolIcon() {
        var i = document.getElementById('tb-ico-vol');
        if (i) { i.className = 'fas ' + volIcon(); i.title = 'Volume ' + (cfg.muted ? 'muted' : cfg.volume + '%'); }
        var q = document.getElementById('tbf-vol-ico');
        if (q) q.className = 'fas ' + volIcon();
    }
    window.trayVolume = function (v) { cfg.volume = +v; if (cfg.muted && v > 0) cfg.muted = false; save('volume', cfg.volume); save('muted', !!cfg.muted); setPct('vol', v); applyVolume(); };
    window.trayMute = function () { save('muted', !cfg.muted); applyVolume(); };

    // ---------- Brightness (a dimming layer over everything) ----------
    var dim = document.createElement('div');
    dim.id = 'tb-dim';
    document.body.appendChild(dim);
    function applyBrightness() { dim.style.opacity = ((100 - cfg.brightness) / 100 * 0.85).toFixed(3); }
    applyBrightness();
    window.trayBrightness = function (v) { cfg.brightness = Math.max(15, +v); save('brightness', cfg.brightness); setPct('bri', cfg.brightness); applyBrightness(); };
    function setPct(k, v) { var s = document.getElementById('tbf-' + k); if (s) s.style.setProperty('--p', v + '%'); var t = document.getElementById('tbf-' + k + '-v'); if (t) t.textContent = Math.round(v); }

    // ---------- Battery ----------
    var battery = null;
    function batIcon() {
        if (!battery) return 'fa-plug';
        var l = battery.level;
        return l > 0.85 ? 'fa-battery-full' : l > 0.6 ? 'fa-battery-three-quarters' : l > 0.35 ? 'fa-battery-half' : l > 0.12 ? 'fa-battery-quarter' : 'fa-battery-empty';
    }
    function batText() {
        if (!battery) return 'Battery info not available';
        var p = Math.round(battery.level * 100) + '%';
        if (battery.charging) return p + ' · ' + (battery.level >= 1 ? 'Fully charged' : 'Charging');
        var t = battery.dischargingTime;
        return p + (isFinite(t) && t > 0 ? ' · ' + Math.floor(t / 3600) + ' h ' + Math.round(t % 3600 / 60) + ' min left' : ' remaining');
    }
    function updateBatIcon() {
        var i = document.getElementById('tb-ico-bat');
        if (!i) return;
        if (!battery) { i.style.display = 'none'; return; }
        i.style.display = '';
        i.className = 'fas ' + batIcon() + (battery.charging ? ' tb-charging' : '') + (battery.level <= 0.12 && !battery.charging ? ' tb-low' : '');
        i.title = batText();
        if (flyType === 'quick') { var t = document.getElementById('tbf-bat'); if (t) t.innerHTML = '<i class="fas ' + batIcon() + '"></i> ' + batText(); }
    }
    // Battery alerts: one pop-up each time the battery reaches a step.
    var BAT_STEPS = [
        [1, 'PLS CHARGE ME', 'fa-battery-empty', true],
        [5, 'PLUG IN NOWWW!!!!', 'fa-battery-empty', true],
        [10, 'PLUG IN SOON', 'fa-battery-quarter', true],
        [15, 'I SUGGEST YOU PLUG IN', 'fa-battery-quarter', true],
        [25, 'YOU HAVE 25% LEFT', 'fa-battery-quarter', false],
        [50, 'YOU\'RE HALFWAY', 'fa-battery-half', false],
        [75, 'STILL PRETTY FULL', 'fa-battery-three-quarters', false]
    ];
    var lastStep = null, batFirst = true; // the step already announced, so each one shows once
    function batAlert(ev) {
        if (!battery || !window.showNotification) return;
        if (window.sysConfig && sysConfig.batAlerts === false) return;
        var pct = Math.round(battery.level * 100);
        var hit = null;
        if (pct >= 100) hit = [100, 'YOU ARE READY', 'fa-battery-full', false];
        else if (!battery.charging) for (var i = 0; i < BAT_STEPS.length; i++) {
            var st = BAT_STEPS[i];
            // Low steps always count; 25/50/75 only right around that number.
            if (pct <= st[0] && (st[3] || pct > st[0] - 5)) { hit = st; break; }
            if (pct <= st[0]) break;
        }
        var first = batFirst; batFirst = false;
        if (!hit) { if (battery.charging) lastStep = null; return; }
        if (lastStep === hit[0]) return;
        // While draining, only announce going down (not 75 again after 50).
        if (hit[0] !== 100 && lastStep !== null && lastStep !== 100 && hit[0] > lastStep) return;
        lastStep = hit[0];
        // On start-up only speak up if the battery is low.
        if (first && !hit[3]) return;
        window.showNotification(hit[1], 'Battery is at ' + pct + '%' + (battery.charging ? ' and charging.' : '.'),
            {app: 'Battery', icon: hit[2], cls: 'bat-toast' + (hit[3] ? ' bat-low' : ''), time: hit[3] ? 10000 : 6000});
    }
    window.testBatteryAlert = function (pct, charging) { battery = {level: pct / 100, charging: !!charging, dischargingTime: Infinity}; batFirst = false; updateBatIcon(); batAlert(); };

    if (navigator.getBattery) {
        navigator.getBattery().then(function (b) {
            battery = b;
            ['levelchange', 'chargingchange', 'dischargingtimechange'].forEach(function (ev) { b.addEventListener(ev, updateBatIcon); });
            b.addEventListener('levelchange', batAlert);
            b.addEventListener('chargingchange', batAlert);
            updateBatIcon();
            batAlert();
        }).catch(function () { updateBatIcon(); });
    }

    // ---------- Quick settings ----------
    RENDER.quick = function () {
        var fs = !!document.fullscreenElement;
        var eco = !!cfg.optBg;
        return '<div class="tbf-tiles">' +
            '<button class="tbf-tile' + (navigator.onLine ? ' on' : '') + '" onclick="trayTile(\'net\')"><i class="fas fa-wifi"></i><span>Wi-Fi</span><small>' + (navigator.onLine ? 'Connected' : 'Offline') + '</small></button>' +
            '<button class="tbf-tile' + (eco ? ' on' : '') + '" onclick="trayTile(\'eco\')"><i class="fas fa-leaf"></i><span>Energy saver</span><small>' + (eco ? 'On' : 'Off') + '</small></button>' +
            '<button class="tbf-tile' + (fs ? ' on' : '') + '" onclick="trayTile(\'fs\')"><i class="fas fa-expand"></i><span>Full screen</span><small>' + (fs ? 'On' : 'Off') + '</small></button>' +
            '</div>' +
            '<div class="tbf-net" id="tbf-net"><i class="fas fa-wifi"></i> ' + netText() + '</div>' +
            '<div class="tbf-slider"><button class="tbf-sico" title="Brightness"><i class="fas fa-sun"></i></button>' +
            '<input type="range" id="tbf-bri" min="15" max="100" value="' + cfg.brightness + '" style="--p:' + cfg.brightness + '%" oninput="trayBrightness(this.value)"><span class="tbf-val" id="tbf-bri-v">' + cfg.brightness + '</span></div>' +
            '<div class="tbf-slider"><button class="tbf-sico" title="Mute" onclick="trayMute()"><i id="tbf-vol-ico" class="fas ' + volIcon() + '"></i></button>' +
            '<input type="range" id="tbf-vol" min="0" max="100" value="' + cfg.volume + '" style="--p:' + cfg.volume + '%" oninput="trayVolume(this.value)"><span class="tbf-val" id="tbf-vol-v">' + cfg.volume + '</span></div>' +
            '<div class="tbf-foot"><span id="tbf-bat">' + (battery ? '<i class="fas ' + batIcon() + '"></i> ' + batText() : '<i class="fas fa-plug"></i> ' + batText()) + '</span>' +
            '<button class="tbf-sico" title="All settings" onclick="trayAction(\'settings\')"><i class="fas fa-gear"></i></button></div>';
    };
    window.trayTile = function (t) {
        if (t === 'net') { var n = document.getElementById('tbf-net'); if (n) n.innerHTML = '<i class="fas fa-wifi"></i> ' + netText(); return; }
        if (t === 'eco') { save('optBg', !cfg.optBg); }
        if (t === 'fs') {
            var d = document.documentElement;
            if (document.fullscreenElement) document.exitFullscreen().catch(function () {});
            else if (d.requestFullscreen) d.requestFullscreen().catch(function () {});
            setTimeout(function () { if (flyType === 'quick') rerender(); }, 300);
            return;
        }
        rerender();
    };
    function rerender() { var f = flyEl(); f.innerHTML = RENDER[flyType](); }

    // ---------- Calendar ----------
    var calMonth = null, calTimer = null;
    RENDER.cal = function () {
        var now = new Date();
        if (!calMonth) calMonth = new Date(now.getFullYear(), now.getMonth(), 1);
        var y = calMonth.getFullYear(), m = calMonth.getMonth();
        var first = new Date(y, m, 1).getDay(), days = new Date(y, m + 1, 0).getDate(), prevDays = new Date(y, m, 0).getDate();
        var cells = '';
        ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].forEach(function (d) { cells += '<span class="tbf-dow">' + d + '</span>'; });
        for (var i = 0; i < 42; i++) {
            var day = i - first + 1, cls = 'tbf-day', label = day;
            if (day < 1) { label = prevDays + day; cls += ' dim'; }
            else if (day > days) { label = day - days; cls += ' dim'; }
            else if (y === now.getFullYear() && m === now.getMonth() && day === now.getDate()) cls += ' today';
            cells += '<span class="' + cls + '">' + label + '</span>';
        }
        return '<div class="tbf-caltop"><div id="tbf-clock"></div><div id="tbf-fulldate"></div></div>' +
            '<div class="tbf-calhead"><b>' + calMonth.toLocaleDateString([], {month: 'long', year: 'numeric'}) + '</b>' +
            '<span><button class="tbf-sico" onclick="trayCal(-1)"><i class="fas fa-chevron-up"></i></button><button class="tbf-sico" onclick="trayCal(1)"><i class="fas fa-chevron-down"></i></button></span></div>' +
            '<div class="tbf-cal">' + cells + '</div>';
    };
    function tickCal() {
        var c = document.getElementById('tbf-clock'), d = document.getElementById('tbf-fulldate');
        if (!c) return;
        var now = new Date();
        c.textContent = now.toLocaleTimeString([], {hour: 'numeric', minute: '2-digit', second: '2-digit', hour12: !(window.sysConfig && sysConfig.clock24)});
        d.textContent = now.toLocaleDateString([], {weekday: 'long', month: 'long', day: 'numeric', year: 'numeric'});
    }
    AFTER.cal = function () { tickCal(); clearInterval(calTimer); calTimer = setInterval(tickCal, 1000); };
    window.trayCal = function (step) {
        calMonth = new Date(calMonth.getFullYear(), calMonth.getMonth() + step, 1);
        flyEl().innerHTML = RENDER.cal();
        tickCal();
    };
    var _toggle = window.toggleTrayFlyout;
    window.toggleTrayFlyout = function (type, e) { if (type === 'cal' && flyType !== 'cal') calMonth = null; return _toggle(type, e); };

    // Close the flyout when the taskbar slides away (an app went full screen).
    // The invisible strip that brings the taskbar back sits over the taskbar's bottom half, so it
    // only catches the mouse while the taskbar is hidden; otherwise clicks go to the taskbar.
    var dock = document.getElementById('dock-container');
    var trigger = document.getElementById('bottom-trigger');
    function syncDock() {
        var hidden = dock.classList.contains('dock-hidden');
        if (trigger) trigger.style.pointerEvents = hidden ? '' : 'none';
        if (hidden) closeTrayFlyout();
    }
    if (dock) { new MutationObserver(syncDock).observe(dock, {attributes: true, attributeFilter: ['class']}); syncDock(); }

    // The taskbar may have been drawn before this file loaded: draw it again with the tray.
    if (!document.querySelector('.tb-tray') && window.renderUI) renderUI();
    refreshTray();

    // Apply saved volume to anything already playing.
    setTimeout(applyVolume, 1500);
})();
