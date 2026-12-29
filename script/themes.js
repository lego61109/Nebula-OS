// OS styles (Settings > OS Style) and the extra settings: display size, 24-hour clock, snow,
// reduce motion, FPS counter, Do Not Disturb, battery alerts, lock time and panic site.
// The console styles put a home screen on the desktop that looks like each console:
//   Xbox        - dark, quick-access buttons at the top, a row of tiles, green highlights.
//   PlayStation - a row of round app icons at the top, the picked one grows and shows its name,
//                 a big title with an Open button, and a Control Center strip at the bottom.
//   Nintendo    - light grey, one row of big square tiles with a glowing blue ring,
//                 small round buttons under them and a thin bar at the bottom.
(function () {
    var STYLES = {xbox: 'Xbox', playstation: 'PlayStation', nintendo: 'Nintendo', 'nintendo-dark': 'Nintendo'};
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
        if (name === 'default') { b.classList.remove('nin-dark'); if (home) { home.remove(); home = null; } return; }
        b.classList.toggle('nin-dark', name === 'nintendo-dark');
        b.classList.add('theme-' + (name === 'nintendo-dark' ? 'nintendo' : name));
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

    var INFO = {
        settings: 'Change how Nebula looks and works',
        store: 'Get new apps and games',
        walls: 'Pick a wallpaper for your home and lock screen',
        account: 'Your name, password and recovery code'
    };
    function info(id) {
        var a = APPS[id] || {}, c = (window.STORE_CATALOG && STORE_CATALOG[id]) || {};
        return {title: a.title || '', sub: c.subtitle || INFO[id] || '', desc: c.description || INFO[id] || '',
            dev: c.developer || 'Nebula-OS', ver: c.version || '', size: c.size || '', cat: c.category || 'System', icon: a.icon || ''};
    }

    // Main colour of an app icon, used to tint tiles and the background like game art does on consoles.
    var colors = {};
    function appColor(id, cb) {
        if (id in colors) { cb(colors[id]); return; }
        var a = APPS[id];
        if (!a || !a.icon) { colors[id] = null; cb(null); return; }
        var im = new Image();
        im.crossOrigin = 'anonymous';
        im.onload = function () {
            var col = null;
            try {
                var c = document.createElement('canvas'); c.width = c.height = 24;
                var x = c.getContext('2d'); x.drawImage(im, 0, 0, 24, 24);
                var d = x.getImageData(0, 0, 24, 24).data, r = 0, g = 0, b = 0, n = 0;
                for (var i = 0; i < d.length; i += 4) {
                    if (d[i + 3] < 128) continue;
                    var mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]);
                    if (mx - mn < 45 || mx < 50) continue; // skip white, grey and black
                    r += d[i]; g += d[i + 1]; b += d[i + 2]; n++;
                }
                if (n > 8) col = [Math.round(r / n), Math.round(g / n), Math.round(b / n)];
            } catch (e) {}
            colors[id] = col; cb(col);
        };
        im.onerror = function () { colors[id] = null; cb(null); };
        im.src = a.icon;
    }
    function rgb(c, a) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
    function dark(c, f) { return [Math.round(c[0] * f), Math.round(c[1] * f), Math.round(c[2] * f)]; }

    function tileHTML(id, i, extra) {
        var a = APPS[id];
        return '<div class="ch-tile' + (extra || '') + '" data-i="' + i + '" data-id="' + id + '" title="' + esc(a.title) + '">' +
            '<div class="ch-art"><img src="' + esc(a.icon) + '" alt=""></div><span class="ch-tname">' + esc(a.title) + '</span><i class="ch-run"></i></div>';
    }
    function allTile(i) {
        return '<div class="ch-tile ch-all" data-i="' + i + '" data-id="__all" title="All apps"><div class="ch-art"><i class="fas fa-th"></i></div><span class="ch-tname">All apps</span></div>';
    }
    function icoBtn(icon, label, act, cls) {
        return '<button class="ch-q' + (cls ? ' ' + cls : '') + '" data-act="' + act + '" title="' + label + '"><i class="fas ' + icon + '"></i><span>' + label + '</span></button>';
    }
    var STATUS = '<div class="ch-status"><i class="fas fa-wifi"></i><span class="ch-bat"></span><span class="ch-clock"></span></div>';
    var USER = '<div class="ch-user"><span class="ch-av"></span><span class="ch-name"></span></div>';

    function discover() {
        var out = [];
        for (var id in (window.STORE_CATALOG || {})) {
            if ((window.installedApps || []).indexOf(id) >= 0) continue;
            out.push(id);
        }
        return out.slice(0, 6);
    }

    var tab = 'all'; // PlayStation: Games / Apps tabs
    function filtered() {
        if (theme() !== 'playstation' || tab === 'all') return appList();
        return appList().filter(function (id) { var g = info(id).cat === 'Games'; return tab === 'games' ? g : !g; });
    }
    function theme() { var t = cfg().osTheme || ''; return t.indexOf('nintendo') === 0 ? 'nintendo' : t; }

    function layoutXbox(tiles) {
        var disc = discover().map(function (id) {
            var c = STORE_CATALOG[id];
            return '<div class="ch-card ch-disc" data-act="app:store"><img src="' + esc(c.icon) + '" alt=""><div><b>' + esc(c.title) + '</b><small>' + esc(c.subtitle || c.category) + '</small></div></div>';
        }).join('');
        return '<div class="ch-amb"></div>' +
            '<div class="ch-top">' + USER + '<div class="ch-quick">' +
                icoBtn('fa-layer-group', 'My games &amp; apps', 'all') + icoBtn('fa-shopping-bag', 'Store', 'app:store') +
                icoBtn('fa-search', 'Search', 'search') + icoBtn('fa-image', 'Wallpapers', 'app:walls') +
                icoBtn('fa-user-circle', 'Account', 'app:account') + icoBtn('fa-cog', 'Settings', 'app:settings') +
                icoBtn('fa-power-off', 'Lock', 'lock') +
            '</div>' + STATUS + '</div>' +
            '<div class="ch-hero"><div class="ch-cat"></div><div class="ch-ftitle"></div><div class="ch-sub"></div>' +
                '<div class="ch-btns"><button class="ch-open" data-act="open">Open</button><button class="ch-more" data-act="app:store" title="Store"><i class="fas fa-ellipsis-h"></i></button></div></div>' +
            '<div class="ch-label">Jump back in</div>' +
            '<div class="ch-row">' + tiles + '</div>' +
            (disc ? '<div class="ch-label ch-dlabel">Discover in the Store</div><div class="ch-discs">' + disc + '</div>' : '');
    }

    function layoutPS(tiles) {
        return '<div class="ch-amb"><img class="ch-bigart" alt=""></div>' +
            '<div class="ch-top"><div class="ch-tabs">' +
                '<button class="ch-tab' + (tab === 'all' ? ' on' : '') + '" data-act="tab:all">All</button>' +
                '<button class="ch-tab' + (tab === 'games' ? ' on' : '') + '" data-act="tab:games">Games</button>' +
                '<button class="ch-tab' + (tab === 'apps' ? ' on' : '') + '" data-act="tab:apps">Apps</button></div>' +
                '<div class="ch-right">' + icoBtn('fa-search', 'Search', 'search') + icoBtn('fa-cog', 'Settings', 'app:settings') + USER + '<span class="ch-clock"></span></div>' +
            '</div>' +
            '<div class="ch-row">' + tiles + '</div>' +
            '<div class="ch-hero"><div class="ch-ftitle"></div><div class="ch-sub"></div>' +
                '<div class="ch-btns"><button class="ch-open" data-act="open">Open</button><button class="ch-more" data-act="app:store" title="Store"><i class="fas fa-ellipsis-h"></i></button></div></div>' +
            '<div class="ch-cards">' +
                '<div class="ch-card"><small>About</small><b class="ch-desc"></b></div>' +
                '<div class="ch-card"><small>Details</small><b class="ch-det"></b></div>' +
                '<div class="ch-card ch-cc" data-act="lock"><small>Control Center</small><b><i class="fas fa-power-off"></i> Lock Nebula</b></div>' +
            '</div>';
    }

    function layoutNin(tiles) {
        return '<div class="ch-top">' + USER + STATUS + '</div>' +
            '<div class="ch-row">' + tiles + '</div>' +
            '<div class="ch-quick">' +
                icoBtn('fa-comment-dots', 'Chat', 'app:chat', 'n-chat') + icoBtn('fa-newspaper', 'News', 'news', 'n-news') +
                icoBtn('fa-shopping-bag', 'Nebula eShop', 'app:store', 'n-shop') + icoBtn('fa-image', 'Album', 'app:walls', 'n-album') +
                icoBtn('fa-gamepad', 'Controllers', 'pads', 'n-pad') + icoBtn('fa-user', 'Account', 'app:account', 'n-acc') +
                icoBtn('fa-cog', 'System Settings', 'app:settings', 'n-set') + icoBtn('fa-power-off', 'Sleep Mode', 'lock', 'n-pow') +
            '</div>' +
            '<div class="ch-bar"><span class="ch-padico"><i class="fas fa-gamepad"></i></span>' +
                '<span class="ch-btnhint"><b class="ch-glyph">+</b> Options</span><span class="ch-btnhint" data-act="open"><b class="ch-glyph">A</b> Start</span></div>';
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
        list = filtered();
        var t = theme();
        var tiles = list.map(function (id, i) { return tileHTML(id, i); }).join('') + allTile(list.length);
        home.className = 'ch-' + t;
        home.innerHTML = t === 'xbox' ? layoutXbox(tiles) : t === 'playstation' ? layoutPS(tiles) : layoutNin(tiles);
        // Tint each tile with its icon colour.
        home.querySelectorAll('.ch-tile').forEach(function (el) {
            var id = el.dataset.id;
            if (id === '__all') return;
            appColor(id, function (c) {
                if (!c || !el.isConnected) return;
                el.style.setProperty('--c1', rgb(c, 1));
                el.style.setProperty('--c2', rgb(dark(c, .45), 1));
                el.style.setProperty('--icon', 'url("' + String(APPS[id].icon).replace(/"/g, '%22') + '")');
                el.classList.add('tinted');
                if (el.classList.contains('sel')) select(sel);
            });
        });
        if (sel > list.length) sel = 0;
        select(sel);
        markRunning();
        tick();
    }

    function select(i) {
        if (!home) return;
        var tiles = home.querySelectorAll('.ch-tile');
        if (!tiles.length) return;
        sel = Math.max(0, Math.min(tiles.length - 1, i));
        tiles.forEach(function (t, n) { t.classList.toggle('sel', n === sel); });
        var id = tiles[sel].dataset.id, all = id === '__all', inf = all ? null : info(id);
        function set(q, v) { var e = home.querySelector(q); if (e) e.textContent = v; }
        set('.ch-ftitle', all ? 'All apps' : inf.title);
        set('.ch-sub', all ? 'Everything installed on Nebula' : inf.sub);
        set('.ch-cat', all ? 'Library' : inf.cat === 'Games' ? 'Game' : 'App');
        set('.ch-desc', all ? 'Open the full list of your apps.' : inf.desc);
        set('.ch-det', all ? list.length + ' apps on your home' : [inf.dev, inf.ver && 'v' + inf.ver, inf.size].filter(Boolean).join(' \u00b7 '));
        var o = home.querySelector('.ch-open');
        if (o) o.textContent = document.getElementById('win-' + id) ? 'Resume' : (inf && inf.cat === 'Games' ? 'Play' : 'Open');
        var art = home.querySelector('.ch-bigart');
        if (art) { if (all) art.removeAttribute('src'); else if (art.getAttribute('src') !== inf.icon) art.src = inf.icon; art.style.display = all ? 'none' : ''; }
        var c = all ? null : colors[id];
        home.style.setProperty('--amb', c ? rgb(c, .55) : 'rgba(255,255,255,.08)');
        home.style.setProperty('--amb2', c ? rgb(dark(c, .35), .9) : 'rgba(0,0,0,.5)');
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
        else if (act === 'search') { try { toggleAppDrawer(); setTimeout(function () { var i = document.querySelector('#app-drawer input'); if (i) i.focus(); }, 80); } catch (err) {} }
        else if (act.indexOf('tab:') === 0) { tab = act.slice(4); sel = 0; build(); }
        else if (act === 'news') { try { showNotification('Nebula News', 'New: console OS styles and controller support. Change the style in Settings.', {icon: 'fa-newspaper', app: 'News'}); } catch (err) {} }
        else if (act === 'pads') { try { var n = 0, ps = navigator.getGamepads ? navigator.getGamepads() : []; for (var k = 0; k < ps.length; k++) if (ps[k]) n++; showNotification('Controllers', (n ? n + ' controller' + (n > 1 ? 's' : '') + ' connected.' : 'No controller connected. Plug one in or press a button on it.') + '<br>Left stick: cursor &middot; A: open &middot; B: back &middot; Home: home', {icon: 'fa-gamepad', app: 'Controllers', urgent: true}); } catch (err) {} }
        else if (act.indexOf('app:') === 0) { var id = act.slice(4); if (APPS[id]) launch(id); else launch('store'); }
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
        var look = nm + '|' + (who ? who.color + '|' + (who.pic || '').length + (who.pic || '').slice(-24) : '');
        if (ne && av && home.__look !== look) {
            home.__look = look;
            ne.textContent = nm;
            av.textContent = who && who.pic ? '' : nm.charAt(0).toUpperCase();
            av.style.background = who && who.pic ? 'url("' + who.pic + '") center / cover no-repeat' : ((who && who.color) || '');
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
