// OS styles (Settings > OS Style) and the extra settings: display size, 24-hour clock, snow,
// reduce motion, FPS counter, Do Not Disturb, battery alerts, lock time and panic site.
// The console styles put a home screen on the desktop that looks like each console:
//   Xbox        - dark, quick-access buttons at the top, a row of tiles, green highlights.
//   PlayStation - a row of round app icons at the top, the picked one grows and shows its name,
//                 a big title with an Open button, and a Control Center strip at the bottom.
//   Nintendo    - light grey, one row of big square tiles with a glowing blue ring,
//                 small round buttons under them and a thin bar at the bottom.
(function () {
    var STYLES = {xbox: 'Xbox', playstation: 'PlayStation', nintendo: 'Nintendo'};
    var RECENT_KEY = 'nebula_recent_apps';
    var home = null, sel = 0, list = [];

    function cfg() { return window.sysConfig || {}; }
    function save() { localStorage.setItem('nebula_sys_config', JSON.stringify(cfg())); }
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }

    // ---------- settings that apply right away ----------
    function apply(key) {
        var c = cfg(), b = document.body;
        if (!b) return;
        b.classList.toggle('no-snow', !!c.noSnow);
        b.classList.toggle('hide-fps', !!c.hideFps);
        b.classList.toggle('reduce-motion', !!c.reduceMotion);
        var z = parseFloat(c.uiScale) || 1;
        document.documentElement.style.zoom = z === 1 ? '' : z;
        if (!key || key === 'clock24') {
            try { updateClock(); } catch (e) {}
            try { updateTaskbarClock(); } catch (e) {}
        }
        if (!key || key === 'osTheme') setStyle(STYLES[c.osTheme] ? c.osTheme : 'default');
    }
    window.nebulaApplySettings = apply;

    window.resetSysSettings = function () {
        var c = cfg();
        ['osTheme', 'uiScale', 'clock24', 'noSnow', 'reduceMotion', 'hideFps', 'dnd', 'batAlerts', 'idleMins', 'panicUrl', 'padOff', 'padSpeed'].forEach(function (k) { delete c[k]; });
        c.optBg = false; c.idleLock = false; c.redirectConfirm = false; c.panicKey = '`'; c.cloak = 'none';
        save();
        try { applySystemSettings(); } catch (e) {}
        try { applyCloak(); } catch (e) {}
        apply();
    };

    // ---------- console home screen ----------
    function setStyle(name) {
        var b = document.body;
        Object.keys(STYLES).forEach(function (k) { b.classList.remove('theme-' + k); });
        b.classList.toggle('theme-console', name !== 'default');
        if (name === 'default') { if (home) { home.remove(); home = null; } return; }
        b.classList.add('theme-' + name);
        build();
    }

    function recent() { try { return JSON.parse(localStorage.getItem(RECENT_KEY) || '[]'); } catch (e) { return []; } }

    function appList() {
        var ids = [];
        function add(id) { if (id && window.APPS && APPS[id] && ids.indexOf(id) < 0) ids.push(id); }
        recent().forEach(add);
        try { (desktopLayout || []).forEach(function (it) { if (it.type === 'folder') (it.apps || []).forEach(add); else add(it.id); }); } catch (e) {}
        for (var k in APPS) if (APPS[k].pinned) add(k);
        try { (installedApps || []).forEach(add); } catch (e) {}
        return ids.slice(0, 14);
    }

    function quickBtn(icon, label, act) {
        return '<button class="ch-q" data-act="' + act + '" title="' + label + '"><i class="fas ' + icon + '"></i><span>' + label + '</span></button>';
    }

    function build() {
        if (!home) {
            home = document.createElement('div');
            home.id = 'console-home';
            var layer = document.getElementById('windows-layer');
            document.body.insertBefore(home, layer);
            home.addEventListener('click', onClick);
            home.addEventListener('mouseover', function (e) {
                var t = e.target.closest('.ch-tile');
                if (t) select(+t.dataset.i);
            });
        }
        list = appList();
        var tiles = list.map(function (id, i) {
            var a = APPS[id];
            return '<div class="ch-tile" data-i="' + i + '" data-id="' + id + '" title="' + esc(a.title) + '">' +
                '<div class="ch-art"><img src="' + esc(a.icon) + '" alt=""></div><span class="ch-tname">' + esc(a.title) + '</span><i class="ch-run"></i></div>';
        }).join('') +
            '<div class="ch-tile ch-all" data-i="' + list.length + '" data-id="__all" title="All apps">' +
            '<div class="ch-art"><i class="fas fa-th"></i></div><span class="ch-tname">All apps</span></div>';

        home.innerHTML =
            '<div class="ch-top">' +
                '<div class="ch-user"><span class="ch-av"></span><span class="ch-name"></span></div>' +
                '<div class="ch-quick">' +
                    quickBtn('fa-store', 'Store', 'app:store') +
                    quickBtn('fa-th', 'My apps', 'all') +
                    quickBtn('fa-image', 'Wallpapers', 'app:walls') +
                    quickBtn('fa-user', 'Account', 'app:account') +
                    quickBtn('fa-cog', 'Settings', 'app:settings') +
                    quickBtn('fa-power-off', 'Lock', 'lock') +
                '</div>' +
                '<div class="ch-status"><i class="fas fa-wifi"></i><span class="ch-bat"></span><span class="ch-clock"></span></div>' +
            '</div>' +
            '<div class="ch-focus"><div class="ch-ftitle"></div><button class="ch-open" data-act="open">Open</button></div>' +
            '<div class="ch-row">' + tiles + '</div>' +
            '<div class="ch-bottom">' +
                '<div class="ch-card" data-act="all"><i class="fas fa-th"></i><b>All apps</b><small>' + list.length + ' on your home</small></div>' +
                '<div class="ch-card" data-act="app:store"><i class="fas fa-store"></i><b>Store</b><small>Get more apps</small></div>' +
                '<div class="ch-card" data-act="app:settings"><i class="fas fa-sliders-h"></i><b>Settings</b><small>OS style and more</small></div>' +
                '<div class="ch-card ch-card-time"><i class="fas fa-clock"></i><b class="ch-clock"></b><small class="ch-date"></small></div>' +
                '<div class="ch-card" data-act="lock"><i class="fas fa-power-off"></i><b>Lock</b><small>Lock Nebula</small></div>' +
            '</div>' +
            '<div class="ch-hints"><span><kbd>&larr;</kbd><kbd>&rarr;</kbd> Move</span><span><kbd>Enter</kbd> Open</span><span class="ch-brand"></span></div>';
        if (sel > list.length) sel = 0;
        select(sel);
        tick();
    }

    function select(i) {
        if (!home) return;
        var tiles = home.querySelectorAll('.ch-tile');
        if (!tiles.length) return;
        sel = Math.max(0, Math.min(tiles.length - 1, i));
        tiles.forEach(function (t, n) { t.classList.toggle('sel', n === sel); });
        var id = tiles[sel].dataset.id;
        var f = home.querySelector('.ch-ftitle');
        if (f) f.textContent = id === '__all' ? 'All apps' : (APPS[id] ? APPS[id].title : '');
        var o = home.querySelector('.ch-open');
        if (o) o.textContent = document.getElementById('win-' + id) ? 'Resume' : 'Open';
    }

    function openSel() {
        var t = home && home.querySelectorAll('.ch-tile')[sel];
        if (t) launch(t.dataset.id);
    }

    function launch(id) {
        if (id === '__all') { try { toggleAppDrawer(); } catch (e) {} return; }
        if (window.APPS && APPS[id]) toggleApp(id);
    }

    function onClick(e) {
        var t = e.target.closest('.ch-tile');
        if (t) { select(+t.dataset.i); launch(t.dataset.id); return; }
        var a = e.target.closest('[data-act]');
        if (!a) return;
        var act = a.dataset.act;
        if (act === 'open') openSel();
        else if (act === 'all') { try { toggleAppDrawer(); } catch (err) {} }
        else if (act === 'lock') { try { nebulaLock(); } catch (err) {} }
        else if (act.indexOf('app:') === 0) launch(act.slice(4));
    }

    function markRunning() {
        if (!home) return;
        home.querySelectorAll('.ch-tile').forEach(function (t) {
            t.classList.toggle('running', !!document.getElementById('win-' + t.dataset.id));
        });
        select(sel);
    }

    var batText = '';
    if (navigator.getBattery) navigator.getBattery().then(function (b) {
        function upd() {
            var p = Math.round(b.level * 100);
            var ic = p > 87 ? 'full' : p > 62 ? 'three-quarters' : p > 37 ? 'half' : p > 12 ? 'quarter' : 'empty';
            batText = '<i class="fas fa-battery-' + ic + '"></i> ' + p + '%' + (b.charging ? ' <i class="fas fa-bolt"></i>' : '');
            tick();
        }
        b.addEventListener('levelchange', upd); b.addEventListener('chargingchange', upd); upd();
    }).catch(function () {});

    function tick() {
        if (!home) return;
        var now = new Date(), c24 = !!cfg().clock24;
        var tm = now.toLocaleTimeString([], {hour: c24 ? '2-digit' : 'numeric', minute: '2-digit', hour12: !c24});
        home.querySelectorAll('.ch-clock').forEach(function (el) { if (el.textContent !== tm) el.textContent = tm; });
        var d = home.querySelector('.ch-date');
        if (d) d.textContent = now.toLocaleDateString([], {weekday: 'long', month: 'short', day: 'numeric'});
        var bt = home.querySelector('.ch-bat');
        if (bt && bt.innerHTML !== batText) bt.innerHTML = batText;
        var who = null;
        try { who = window.NebulaAccounts && NebulaAccounts.who(); } catch (e) {}
        var nm = who ? who.name : 'Guest';
        var ne = home.querySelector('.ch-name'), av = home.querySelector('.ch-av');
        if (ne && ne.textContent !== nm) {
            ne.textContent = nm;
            av.textContent = nm.charAt(0).toUpperCase();
            av.style.background = (who && who.color) || '';
        }
        var br = home.querySelector('.ch-brand');
        if (br) br.textContent = STYLES[cfg().osTheme] ? 'Nebula OS \u00b7 ' + STYLES[cfg().osTheme] + ' style' : '';
    }
    setInterval(tick, 1000);

    // Keep the home screen up to date as apps open and close.
    function wrap(name, after) {
        var orig = window[name];
        if (typeof orig !== 'function') return;
        window[name] = function () {
            var r = orig.apply(this, arguments);
            try { after.apply(this, arguments); } catch (e) {}
            return r;
        };
    }
    wrap('openWindow', function (id) {
        if (!window.APPS || !APPS[id] || !document.getElementById('win-' + id)) return;
        var r = recent().filter(function (x) { return x !== id; });
        r.unshift(id);
        localStorage.setItem(RECENT_KEY, JSON.stringify(r.slice(0, 8)));
        markRunning();
    });
    wrap('closeWindow', markRunning);
    wrap('minimizeWindow', markRunning);
    wrap('registerStoreApp', function () { if (home) build(); });
    wrap('saveDesktop', function () { if (home) build(); });
    wrap('unlockSystem', function () { if (home) setTimeout(build, 300); });

    function homeVisible() {
        if (!home) return false;
        var lock = document.getElementById('lock-screen');
        if (lock && lock.classList.contains('active')) return false;
        if (document.querySelector('.window.active:not(.minimized)')) return false;
        var dr = document.getElementById('app-drawer'), sm = document.getElementById('start-menu');
        if (dr && dr.classList.contains('open')) return false;
        if (sm && sm.classList.contains('open')) return false;
        var lg = document.getElementById('acc-login');
        if (lg && lg.offsetParent) return false;
        return true;
    }

    document.addEventListener('keydown', function (e) {
        if (!homeVisible()) return;
        var tg = e.target;
        if (tg && (tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA' || tg.isContentEditable)) return;
        if (e.key === 'ArrowRight') { select(sel + 1); e.preventDefault(); }
        else if (e.key === 'ArrowLeft') { select(sel - 1); e.preventDefault(); }
        else if (e.key === 'Enter') { openSel(); e.preventDefault(); }
        else return;
        var t = home.querySelectorAll('.ch-tile')[sel];
        if (t && t.scrollIntoView) t.scrollIntoView({block: 'nearest', inline: 'nearest'});
    });

    window.nebulaRebuildHome = function () { if (home) build(); };
    // Used by the controller support (script/gamepad.js).
    window.nebulaConsoleHome = {
        visible: homeVisible,
        move: function (d) { select(sel + d); var t = home && home.querySelectorAll('.ch-tile')[sel]; if (t && t.scrollIntoView) t.scrollIntoView({block: 'nearest', inline: 'nearest'}); },
        open: openSel
    };
    apply();
    // Apps from the Store and the account name can arrive a little later.
    setTimeout(function () { if (home) build(); }, 1500);
})();
