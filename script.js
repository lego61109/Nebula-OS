var _SYSTEM_PATHS = ["C:/Windows/System32/kernel32.dll", "/var/www/html/nebula-os/", "https://nebula-os.local/api/v1/auth"];
// ---------- Saved data from before the Nebula rename ----------
// Copy settings saved under the old "cine" names so nothing is lost after the rename.
(function migrateCineData() {
    var keys = {
        'cine_sys_config': 'nebula_sys_config', 'cine_installed_apps': 'nebula_installed_apps',
        'cine_desktop_v2': 'nebula_desktop_v2', 'cine_unlocked_wp': 'nebula_unlocked_wp',
        'cinify_playlists': 'nebulify_playlists', 'cinify_liked': 'nebulify_liked', 'cinify_cache': 'nebulify_cache'
    };
    try {
        for(var oldKey in keys) {
            var v = localStorage.getItem(oldKey);
            if(v !== null && localStorage.getItem(keys[oldKey]) === null) localStorage.setItem(keys[oldKey], v);
            localStorage.removeItem(oldKey);
        }
        // The hub app's id changed from "cine" to "nebula".
        var pins = JSON.parse(localStorage.getItem('c_pins_v2') || 'null');
        if(pins && 'cine' in pins) { pins.nebula = pins.cine; delete pins.cine; localStorage.setItem('c_pins_v2', JSON.stringify(pins)); }
        var desk = JSON.parse(localStorage.getItem('nebula_desktop_v2') || 'null');
        if(desk) {
            desk.forEach(function(item) {
                if(item.id === 'cine') item.id = 'nebula';
                if(item.apps) item.apps = item.apps.map(function(a) { return a === 'cine' ? 'nebula' : a; });
            });
            localStorage.setItem('nebula_desktop_v2', JSON.stringify(desk));
        }
        var cfg = JSON.parse(localStorage.getItem('nebula_sys_config') || 'null');
        if(cfg && (cfg.homeWallpaper === '55Cine' || cfg.lockWallpaper === '55Cine')) {
            if(cfg.homeWallpaper === '55Cine') cfg.homeWallpaper = '55Nebula';
            if(cfg.lockWallpaper === '55Cine') cfg.lockWallpaper = '55Nebula';
            localStorage.setItem('nebula_sys_config', JSON.stringify(cfg));
        }
    } catch(e) {}
})();


// ---------- Nebula Premium ($5 one-time) ----------
// Kept inside script.js (not its own file) so a cached index.html can never load this
// script without it.
// YouTube, Nebula AI, every wallpaper and full-length music need Premium.
// Free users get a few wallpapers and 30-second song previews.
//
// How a sale works: the buyer scans the QR code (Cash App $Jdvl23, $5), then opens a support
// ticket in Chat (#support) with the payment screenshot and their username, and you send them a key. Cash App cannot
// tell this page that a payment went through, so the key is what unlocks Premium.
//
// Keys are made by the owner in the Account app (Keys card). Each key works once and unlocks
// Premium on the username account that uses it (see script/accounts.js).
// Older shared codes: browsers that already used one keep Premium; they can't be used again.
var PREMIUM_CODE_HASHES = [
    'cf1f7d55a41e5e8736e09e9eb329cbbf9238b80d11d0f2ad4ec6201848ed9f94'
];
var PREMIUM_PRICE = '$5';
var PREMIUM_CASHTAG = '$Jdvl23';
var PREMIUM_PAY_URL = 'https://cash.app/$Jdvl23/5';
// Apps that need Premium to open.
var PREMIUM_APPS = {youtube: 'YouTube', ai: 'Nebula AI'};
// How many wallpapers in the Wallpapers app are free, and how long free song previews are.
var FREE_WALLPAPERS = 6;
var FREE_SONG_SECONDS = 30;

// The paywall's styles live here (not in style.css) so it looks right even if an older
// style.css is served from jsDelivr's cache.
(function() {
    var st = document.createElement('style');
    st.id = 'premium-paywall-css';
    st.textContent = "#premium-paywall { position: fixed; inset: 0; z-index: 2147483000; display: none; align-items: center; justify-content: center; background: rgba(0,0,0,0.7); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); font-family: 'Rajdhani', sans-serif; }\n#premium-paywall.open { display: flex; }\n#premium-paywall .pw-card { position: relative; width: min(560px, 92vw); max-height: 92vh; overflow-y: auto; background: #0e0e12; color: #f5f5f7; border: 1px solid #2c2c36; border-radius: 18px; padding: 26px 28px 22px; box-shadow: 0 30px 80px rgba(0,0,0,0.6); }\n#premium-paywall .pw-x { position: absolute; top: 12px; right: 14px; background: none; border: none; color: #888; font-size: 26px; cursor: pointer; line-height: 1; }\n#premium-paywall .pw-x:hover { color: #fff; }\n#premium-paywall .pw-tag { display: inline-block; font-size: 12px; font-weight: 700; letter-spacing: 2px; color: #fff; background: linear-gradient(90deg, #00d632, #00a827); padding: 3px 10px; border-radius: 20px; }\n#premium-paywall h2 { font-size: 26px; margin: 10px 0 4px; }\n#premium-paywall .pw-sub { color: #a5a5ae; font-size: 15px; margin: 0 0 16px; }\n#premium-paywall .pw-body { display: flex; gap: 20px; align-items: center; flex-wrap: wrap; }\n#premium-paywall .pw-qr { flex-shrink: 0; display: block; background: #fff; border-radius: 12px; padding: 6px; }\n#premium-paywall .pw-qr img { display: block; width: 170px; height: 170px; }\n#premium-paywall .pw-steps { flex: 1; min-width: 200px; margin: 0; padding-left: 20px; font-size: 15px; line-height: 1.5; }\n#premium-paywall .pw-steps a { color: #00d632; }\n#premium-paywall .pw-form { display: flex; gap: 10px; margin-top: 18px; }\n#premium-paywall .pw-form input { flex: 1; min-width: 0; background: #1a1a20; color: #fff; border: 1px solid #333; border-radius: 10px; padding: 10px 12px; font: inherit; font-size: 16px; letter-spacing: 1px; text-transform: uppercase; outline: none; }\n#premium-paywall .pw-form input:focus { border-color: #00d632; }\n#premium-paywall .pw-form button { background: #00d632; color: #000; border: none; border-radius: 10px; padding: 0 20px; font: inherit; font-size: 16px; font-weight: 700; cursor: pointer; }\n#premium-paywall .pw-msg { min-height: 20px; margin-top: 8px; font-size: 14px; color: #a5a5ae; }\n#premium-paywall .pw-msg.ok { color: #00d632; }\n#premium-paywall .pw-msg.bad { color: #ff5a5a; }";
    (document.head || document.documentElement).appendChild(st);
})();

var NebulaPremium = (function() {
    var KEY = 'nebula_premium_v1';

    function isPremium() {
        try {
            // A Premium key redeemed on the signed-in account (works on any computer)...
            if(window.NebulaAccounts && NebulaAccounts.perks && NebulaAccounts.perks().premium) return true;
            // ...or an older unlock code used in this browser.
            var v = JSON.parse(localStorage.getItem(KEY) || 'null');
            return !!(v && PREMIUM_CODE_HASHES.indexOf(v.h) !== -1);
        } catch(e) { return false; }
    }

    // Resolves to true, false (not valid) or a message to show.
    function redeem(code) {
        code = String(code || '').trim().toUpperCase();
        if(!code) return Promise.resolve(false);
        // New one-use keys: PREM-XXXX-XXXX-XXXX, kept on the account.
        if(/^PREM/.test(code.replace(/[^A-Z0-9]/g, ''))) {
            if(!window.NebulaAccounts || !NebulaAccounts.redeemKey) return Promise.resolve('Sign in first, then use the key.');
            return NebulaAccounts.redeemKey({code: code}).then(function(r) { return r && r.ok ? true : (r && r.message) || false; });
        }
        // Older shared codes still work where they were already used (see isPremium), but can't be
        // used again: every new buyer gets their own one-use key.
        return Promise.resolve(false);
    }

    var box = null;
    function build() {
        box = document.createElement('div');
        box.id = 'premium-paywall';
        box.innerHTML =
            '<div class="pw-card" role="dialog" aria-modal="true" aria-labelledby="pw-title">' +
                '<button class="pw-x" aria-label="Close">&times;</button>' +
                '<div class="pw-tag">NEBULA PREMIUM</div>' +
                '<h2 id="pw-title">Unlock <span id="pw-what">everything</span></h2>' +
                '<p class="pw-sub">One-time payment of <b>' + PREMIUM_PRICE + '</b>. Unlocks YouTube, Nebula AI, every wallpaper and full-length music.</p>' +
                '<div class="pw-body">' +
                    '<a class="pw-qr" href="' + PREMIUM_PAY_URL + '" target="_blank" rel="noopener"><img src="script/cashapp-qr.svg" alt="QR code to pay ' + PREMIUM_PRICE + ' to ' + PREMIUM_CASHTAG + ' on Cash App"></a>' +
                    '<ol class="pw-steps">' +
                        '<li>Scan the QR code with your phone camera, or <a href="' + PREMIUM_PAY_URL + '" target="_blank" rel="noopener">open Cash App</a>.</li>' +
                        '<li>Send <b>' + PREMIUM_PRICE + '</b> to <b>' + PREMIUM_CASHTAG + '</b>.</li>' +
                        '<li>Open <a href="#" class="pw-chat">Chat</a>, go to <b>#support</b> and click <b>Open a ticket</b>. Send a screenshot of your payment and your Nebula username to get your key.</li>' +
                        '<li>Type the key below. It unlocks Premium on your account, on any computer.</li>' +
                    '</ol>' +
                '</div>' +
                '<form class="pw-form"><input id="pw-code" type="text" placeholder="PREM-XXXX-XXXX-XXXX" autocomplete="off" spellcheck="false" aria-label="Unlock key"><button type="submit">Unlock</button></form>' +
                '<div class="pw-msg" id="pw-msg" aria-live="polite"></div>' +
            '</div>';
        document.body.appendChild(box);
        box.addEventListener('click', function(e) { if(e.target === box) hide(); });
        box.querySelector('.pw-x').addEventListener('click', hide);
        box.querySelector('.pw-chat').addEventListener('click', function(e) { e.preventDefault(); hide(); openChatApp(); });
        box.querySelector('.pw-form').addEventListener('submit', function(e) {
            e.preventDefault();
            var msg = document.getElementById('pw-msg');
            msg.className = 'pw-msg';
            msg.textContent = 'Checking...';
            redeem(document.getElementById('pw-code').value).then(function(ok) {
                if(ok === true) {
                    msg.classList.add('ok');
                    msg.textContent = 'Premium unlocked. Enjoy!';
                    var then = box._then;
                    box._then = null;
                    setTimeout(function() { hide(); if(then) then(); }, 900);
                } else {
                    msg.classList.add('bad');
                    msg.textContent = typeof ok === 'string' ? ok : 'That code is not valid.';
                }
            }).catch(function() {
                msg.classList.add('bad');
                msg.textContent = 'Could not check the code in this browser.';
            });
        });
    }

    // Open Chat (installing it first if needed) so the buyer can open a support ticket.
    function openChatApp() {
        if(window.APP_BRIDGE && APP_BRIDGE.store && installedApps.indexOf('chat') === -1) APP_BRIDGE.store.install('chat');
        if(window.openWindow) openWindow('chat');
    }

    // Show the paywall. "what" names the thing being unlocked; "then" runs after a successful unlock.
    function show(what, then) {
        if(!box) build();
        document.getElementById('pw-what').textContent = what || 'everything';
        document.getElementById('pw-msg').textContent = '';
        document.getElementById('pw-code').value = '';
        box._then = then || null;
        box.classList.add('open');
        setTimeout(function() { document.getElementById('pw-code').focus(); }, 50);
    }
    function hide() { if(box) box.classList.remove('open'); }

    // Bridge for app iframes (Wallpapers, Music): status and opening the paywall.
    var bridge = {
        status: function() { return {premium: isPremium(), freeWallpapers: FREE_WALLPAPERS, freeSongSeconds: FREE_SONG_SECONDS}; },
        paywall: function(what) { show(typeof what === 'string' ? what : 'everything'); return true; }
    };

    return {isPremium: isPremium, redeem: redeem, show: show, hide: hide, bridge: bridge, requiresPremium: function(id) { return !!PREMIUM_APPS[id]; }};
})();

// Let apps know when Premium is unlocked, so a locked wallpaper list or song preview can refresh.
document.addEventListener('nebula-premium', function() {
    document.querySelectorAll('#windows-layer iframe').forEach(function(f) {
        try { f.contentWindow.postMessage({nebula: 'premium', premium: true}, '*'); } catch(e) {}
    });
});

var _devBuildVer = "3.0.1";

// System apps. Everything else is downloaded from the Nebula Store (STORE_CATALOG below).
var APPS = {
    'settings': {title: 'Settings', internal: true, icon: 'https://cdn.iconscout.com/icon/free/png-256/free-apple-settings-icon-svg-download-png-493162.png', pinned: true},
    'store': {title: 'Nebula Store', path: 'script/Apps/Store/index.html', icon: 'script/Apps/Store/icons/store.png', pinned: true},
    'walls': {title: 'Wallpapers', path: 'script/Apps/Walls/index.html', icon: 'script/Apps/Walls/icon.svg', pinned: true},
    'account': {title: 'Account', path: 'script/Apps/Account/index.html', icon: 'script/Apps/Account/icon.svg', pinned: true},
};

// ---------- Nebula Store ----------
// Apps that are not part of Nebula-OS until the user installs them from the Nebula Store.
// To add another one: drop its files in script/Apps/<Name>/ and add an entry here.
var STORE_CATALOG = {
    'minecraft': {
        title: 'Minecraft Launcher',
        subtitle: 'Build, explore and survive',
        headline: 'Your world. Your rules. Right in Nebula-OS.',
        category: 'Games',
        developer: 'Eaglercraft',
        version: '26.2 · 1.8.8',
        size: '72 MB',
        bytes: 18002822,
        age: '7+',
        featured: true,
        path: 'script/Apps/Minecraft/index.html',
        // The store downloads the game itself while installing, so the first launch is quick.
        download: 'Games/eaglercraft-1.8.8.html',
        icon: 'script/Apps/Minecraft/icon.jpg',
        preview: 'Videos/Minecraft01.mp4',
        allow: 'fullscreen; autoplay; gamepad; pointer-lock; clipboard-read; clipboard-write',
        description: 'The Minecraft Launcher for Nebula-OS, running in your browser through Eaglercraft.\n\nPick Java Edition (Eaglercraft 26.2) or the classic Eaglercraft 1.8.8, then press PLAY. Play singleplayer worlds, build anything you can imagine, and survive the night. Worlds are saved in this browser, so they are still there the next time you open the game.',
        note: 'Tip: click inside the game to capture the mouse, press Esc to release it. Use the window\'s minimize button to keep your world running in the background.'
    },
    'nebula': {
        title: 'Nebula Movies', subtitle: 'Watch free movies', category: 'Apps', developer: 'Nebula-OS', version: '3.0', size: '190 KB', age: '13+',
        path: 'script/Apps/Nebula/index.html', icon: 'script/Apps/Nebula/icon.svg', allow: 'autoplay; fullscreen; encrypted-media; picture-in-picture',
        description: 'Thousands of free movies with trending, top rated and new releases. Movies play right inside the app through Nebula Proxy.'
    },
    'youtube': {
        title: 'YouTube', subtitle: 'Premium · Watch videos', category: 'Apps', developer: 'Nebula-OS', version: '1.0', size: '24 KB', age: '4+',
        path: 'script/Apps/YouTube/index.html', icon: 'script/Apps/YouTube/icon.svg', allow: 'autoplay; fullscreen; encrypted-media; picture-in-picture',
        description: 'Needs Nebula Premium ($5 one-time).\n\nSearch and watch YouTube videos. Videos play right inside the app through Nebula Proxy, even where YouTube is blocked.'
    },
    'ai': {
        title: 'Nebula AI', subtitle: 'Premium · Chat with AI', category: 'Apps', developer: 'Nebula-OS', version: '1.1', size: '24 KB', age: '12+',
        path: 'script/Apps/AI/index.html', icon: 'script/Apps/AI/icon.png', allow: 'clipboard-write',
        description: 'Needs Nebula Premium ($5 one-time).\n\nAsk questions, get help with homework, write stories and ask about pictures. Works with no key, or use your own free key from Gemini, Groq, OpenRouter, Mistral, Cerebras, Hugging Face or Cohere.'
    },
    'term': {
        title: 'Spotify', subtitle: 'Nebula Music', category: 'Apps', developer: 'Nebula-OS', version: '2.0', size: '44 KB', age: '4+',
        path: 'script/Apps/Spotify/index.html', icon: 'https://cdn.pixabay.com/photo/2016/10/22/00/15/spotify-1759471_1280.jpg',
        description: 'Nebula Music: search and play songs (30-second previews for free, full songs with Nebula Premium), with trending playlists for every genre.'
    },
    'chat': {
        title: 'Chat', subtitle: 'Servers, DMs and chat', category: 'Apps', developer: 'Nebula-OS', version: '3.0', size: '120 KB', age: '13+',
        path: 'script/Apps/Chat/index.html', icon: 'script/Apps/Chat/icon.svg',
        description: 'Chat with everyone on Nebula-OS. Join the Nebula server or make your own with channels, roles, moderators and Nebula Bot (support tickets, anti-raid, blocked words, /ban /kick /timeout /warn). Encrypted DMs and Nebula Nitro too. Messages disappear after 12 hours, so never share personal info.'
    },
    'files': {
        title: 'Nebula Play', subtitle: 'Your own games', category: 'Games', developer: 'Nebula-OS', version: '4.0', size: '2 KB', age: '12+',
        path: 'script/Apps/Ps5/index.html', icon: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQ-OeL_be7RFaoHi3PswkuAR5XcMgBNRDynsg&s', allow: 'autoplay; fullscreen; gamepad; clipboard-read; clipboard-write; encrypted-media; keyboard-map; pointer-lock',
        description: 'Opens the games page you put in the Nebula-play folder, right inside Nebula.'
    },
    'geodash': {
        title: 'Geometry Dash', subtitle: 'Jump, fly and flip', category: 'Games', developer: 'Nebula-OS', version: '1.0', size: '52 KB', age: '4+',
        path: 'script/Apps/GeometryDash/index.html', icon: 'script/Apps/GeometryDash/icon.jpg', allow: 'fullscreen; autoplay; gamepad; pointer-lock',
        description: 'Jump and fly your way through danger in this rhythm-based action platformer.'
    },
    // Scramjet web proxy. start.svg installs its service worker on jsDelivr, which then serves the proxy page.
    'proxy': {
        title: 'Nebula Proxy', subtitle: 'Browse the web', category: 'Apps', developer: 'Nebula-OS', version: 'Scramjet 2', size: '2.6 MB', age: '13+',
        path: 'Proxy/start.svg', download: 'Proxy/start.svg', icon: 'Proxy/icon.svg', allow: 'fullscreen; autoplay; clipboard-read; clipboard-write',
        description: 'A web browser that loads sites through the Scramjet proxy.'
    }
};


var installedApps = JSON.parse(localStorage.getItem('nebula_installed_apps') || '[]').filter(function(id) { return STORE_CATALOG[id]; });

function registerStoreApp(id) {
    let c = STORE_CATALOG[id];
    APPS[id] = {title: c.title, path: c.path, icon: c.icon, allow: c.allow, pinned: APPS[id] ? APPS[id].pinned : false, fromStore: true};
}
installedApps.forEach(registerStoreApp);

var NebulaStore = {
    list: function() {
        let out = [];
        let abs = function(p) { return p ? new URL(p, location.href).href : p; };
        for(let id in STORE_CATALOG) {
            let c = STORE_CATALOG[id];
            out.push(Object.assign({}, c, {id: id, builtin: false, installed: installedApps.indexOf(id) !== -1,
                path: abs(c.path), download: abs(c.download), icon: abs(c.icon), preview: abs(c.preview)}));
        }
        return out;
    },
    // arg: an app id, or {id, place} where place is 'taskbar', 'desktop' or 'both'
    // (the Store asks the user when the download finishes).
    install: function(arg) {
        let id = typeof arg === 'string' ? arg : arg && arg.id;
        let place = arg && arg.place;
        if(!STORE_CATALOG[id] || installedApps.indexOf(id) !== -1) return;
        installedApps.push(id);
        localStorage.setItem('nebula_installed_apps', JSON.stringify(installedApps));
        registerStoreApp(id);
        if(place === 'taskbar' || place === 'both') {
            APPS[id].pinned = true;
            syncPins();
        }
        if(place === 'desktop' || place === 'both') addDesktopShortcut(id);
        renderUI();
        let where = place === 'both' ? 'the taskbar and desktop' : place === 'taskbar' ? 'the taskbar' : place === 'desktop' ? 'the desktop' : 'the App Drawer';
        showNotification('Nebula Store', STORE_CATALOG[id].title + ' is installed. Open it from ' + where + '.');
    },
    uninstall: function(id) {
        let i = installedApps.indexOf(id);
        if(i === -1) return;
        installedApps.splice(i, 1);
        localStorage.setItem('nebula_installed_apps', JSON.stringify(installedApps));
        if(document.getElementById('win-' + id)) closeWindow(id);
        delete APPS[id];
        syncPins();
        // Take it off the desktop.
        desktopLayout = desktopLayout.filter(function(item) { return item.id !== id; });
        saveDesktop();
        renderUI();
    },
    open: function(id) {
        if(APPS[id]) toggleApp(id);
    }
};

// ---------- Desktop grid ----------
// Desktop icons sit in a fixed grid of columns and rows (no free placement, no folders).
var DESK_X0 = 20, DESK_Y0 = 20, DESK_CW = 100, DESK_CH = 110;
function deskRows() { return Math.max(1, Math.floor((window.innerHeight - 48 - DESK_Y0 - 95) / DESK_CH) + 1); }
function deskCols() { return Math.max(1, Math.floor((window.innerWidth - DESK_X0 - 80) / DESK_CW) + 1); }
function deskCellOf(x, y) {
    return { c: Math.max(0, Math.round((x - DESK_X0) / DESK_CW)), r: Math.min(deskRows() - 1, Math.max(0, Math.round((y - DESK_Y0) / DESK_CH))) };
}
function deskTaken(c, r, skip) {
    return desktopLayout.some(function(it, i) {
        if(i === skip) return false;
        let k = deskCellOf(it.x, it.y);
        return k.c === c && k.r === r;
    });
}
// The free cell closest to (c, r).
function deskNearestFree(c, r, skip) {
    let rows = deskRows(), cols = Math.max(deskCols(), c + 1);
    let best = null, bd = Infinity;
    for(let cc = 0; cc < cols + 2; cc++) for(let rr = 0; rr < rows; rr++) {
        if(deskTaken(cc, rr, skip)) continue;
        let d = (cc - c) * (cc - c) + (rr - r) * (rr - r);
        if(d < bd) { bd = d; best = { c: cc, r: rr }; }
    }
    return best || { c: c, r: r };
}
function deskPlace(item, c, r) { item.x = DESK_X0 + c * DESK_CW; item.y = DESK_Y0 + r * DESK_CH; }
// First free cell going down the first column, then the next column.
function deskFirstFree() {
    let rows = deskRows();
    for(let c = 0; c < 200; c++) for(let r = 0; r < rows; r++) if(!deskTaken(c, r, -1)) return { c: c, r: r };
    return { c: 0, r: 0 };
}

// Put an app icon on the first free spot of the desktop grid.
function addDesktopShortcut(id) {
    if(desktopLayout.some(function(it) { return it.id === id; })) return;
    let k = deskFirstFree();
    let item = {type: 'app', id: id};
    deskPlace(item, k.c, k.r);
    desktopLayout.push(item);
    saveDesktop();
}

// Online live wallpapers picked in the Live Walls app.
var NebulaWalls = {
    current: function() {
        return {home: sysConfig.homeWallpaper, lock: sysConfig.lockWallpaper};
    },
    set: function(arg) {
        if(!arg || !/^https:\/\//.test(arg.url)) return false;
        let mode = arg.mode || 'both';
        if(sysConfig.optBg) updateSysSetting('optBg', false);
        if(!sysConfig.wpLoop) updateSysSetting('wpLoop', true);
        if(mode === 'home' || mode === 'both') {
            applyMediaToElements(arg.url, document.getElementById('bg-video'), document.getElementById('bg-img'), true);
            updateSysSetting('homeWallpaper', arg.url);
        }
        if(mode === 'lock' || mode === 'both') {
            applyMediaToElements(arg.url, document.getElementById('lock-video'), document.getElementById('lock-img'), false);
            updateSysSetting('lockWallpaper', arg.url);
        }
        updateWallpaperLoop();
        return true;
    }
};

// ---------- App bridge ----------
// Apps run inside iframes and talk to the OS with postMessage. This works both from a
// web server and when index.html is opened straight from disk (file://), where the
// browser blocks apps from touching window.parent directly.
var APP_BRIDGE = {store: NebulaStore, walls: NebulaWalls, premium: NebulaPremium.bridge};

window.addEventListener('message', function(e) {
    let m = e.data;
    if(!m || m.nebula !== 'call') return;
    // Only answer app windows of our own, and only with the API that app is for.
    let frames = document.querySelectorAll('#windows-layer iframe');
    let appId = null;
    for(let i = 0; i < frames.length; i++) {
        if(frames[i].contentWindow === e.source) appId = frames[i].id.replace('frame-', '');
    }
    // The premium API (status + paywall) is open to every app window.
    if(!appId || (appId !== m.api && m.api !== 'premium')) return;
    let api = APP_BRIDGE[m.api];
    if(!api || typeof api[m.method] !== 'function') return;
    let src = e.source, reply = function(result) { src.postMessage({nebula: 'reply', id: m.id, result: result === undefined ? null : result}, '*'); };
    let result;
    try { result = api[m.method](m.arg); } catch(err) { result = {error: String(err)}; }
    // Some APIs (Account) answer later: wait for their promise.
    if(result && typeof result.then === 'function') result.then(reply, function(err) { reply({error: String(err && err.message || err)}); });
    else reply(result);
});

var savedPins = localStorage.getItem('c_pins_v2');
if(savedPins) {
    let p = JSON.parse(savedPins);
    for(let k in p) {
        if(APPS[k]) APPS[k].pinned = p[k];
    }
}

function syncPins() {
    let obj = {};
    for(let k in APPS) obj[k] = APPS[k].pinned;
    localStorage.setItem('c_pins_v2', JSON.stringify(obj));
}

var wallpaperRegistry = {
    "green": {id: "green", name: "Green Anime", url: "Videos/green.mp4", locked: false},
    "45E33": {id: "45E33", name: "45E33", url: "Videos/45E33.mp4", locked: false},
    "99Med": {id: "99Med", name: "99 Med", url: "Videos/99Med.mp4", locked: false},
    "F-1": {id: "F-1", name: "F-1 Formula", url: "Videos/F-1.mp4", locked: false},
    "Minecraft01": {id: "Minecraft01", name: "Minecraft 01", url: "Videos/Minecraft01.mp4", locked: false},
    "Minecraft02": {id: "Minecraft02", name: "Minecraft 02", url: "Videos/Minecraft02.mp4", locked: false},
    "Minecraft03": {id: "Minecraft03", name: "Minecraft 03", url: "Videos/Minecraft03.mp4", locked: false},
    "Monkey": {id: "Monkey", name: "Monkey", url: "Videos/Monkey.mp4", locked: false},
    "SnowFox": {id: "SnowFox", name: "Snow Fox", url: "Videos/SnowFox.mp4", locked: false},
    "Supra": {id: "Supra", name: "Supra Drift", url: "Videos/Supra.jpg", locked: false},
    "CozyFox": {id: "CozyFox", name: "Cozy Fox", url: "Videos/CozyFox.mp4", locked: false},
    "RainyCity": {id: "RainyCity", name: "Rainy City", url: "Videos/RainyCity.mp4", locked: false},
    "Gojo": {id: "Gojo", name: "Gojo", url: "Videos/Gojo.mp4", locked: false},
    "BlackHole": {id: "BlackHole", name: "Black Hole", url: "Videos/BlackHole.mp4", locked: false},
    "Desktop": {id: "Desktop", name: "Desktop Lines", url: "Videos/Desktop.mp4", locked: false}
};

var sysConfig = JSON.parse(localStorage.getItem('nebula_sys_config')) || {};
if(sysConfig.optBg === undefined) sysConfig.optBg = false;
if(sysConfig.wpLoop === undefined) sysConfig.wpLoop = true;
// One-time fix: older versions left video wallpapers frozen (loop off by default, and the
// FPS check saved "Optimized Background" permanently). Turn looping on and un-pause once.
if(!sysConfig.wallpaperFix1) {
    sysConfig.wpLoop = true;
    sysConfig.optBg = false;
    sysConfig.wallpaperFix1 = true;
    localStorage.setItem('nebula_sys_config', JSON.stringify(sysConfig));
}
// Lock screen: only after being away a while (10 minutes unless changed in Settings), never while
// Movies or YouTube is open. One-time move to the new setting: on, and at least 10 minutes.
if(!sysConfig.lockFix1) {
    sysConfig.idleLock = true;
    if(!(parseInt(sysConfig.idleMins, 10) >= 10)) sysConfig.idleMins = '10';
    sysConfig.lockFix1 = true;
    localStorage.setItem('nebula_sys_config', JSON.stringify(sysConfig));
}
if(sysConfig.redirectConfirm === undefined) sysConfig.redirectConfirm = false; 
if(!sysConfig.panicKey) sysConfig.panicKey = '`';
// Default desktop wallpaper: "Minecraft Candy Cane Christmas Window" (online, from the Wallpapers app).
var DEFAULT_HOME_WALLPAPER = 'https://play.wallsflow.com/files/2026-11/b30afa10d1_minecraft-winter-christmas-window-view-wallsflow-com.mp4';
if(!sysConfig.homeWallpaper) sysConfig.homeWallpaper = DEFAULT_HOME_WALLPAPER;
// One time: anyone still on the old default (Snake Skeleton) moves to the new default.
if(!sysConfig.defaultWp2) {
    if(sysConfig.homeWallpaper === 'Default') sysConfig.homeWallpaper = DEFAULT_HOME_WALLPAPER;
    sysConfig.defaultWp2 = true;
    localStorage.setItem('nebula_sys_config', JSON.stringify(sysConfig));
}
if(!sysConfig.lockWallpaper) sysConfig.lockWallpaper = 'green';

// Wallpapers that were taken out (not school appropriate). Anyone using one goes back to the defaults.
var REMOVED_WALLPAPERS = ["bd807a33e2_skirk-unlimited-throwing-simulation-genshin-impact-live-wall-wallsflow-com.mp4", "09aa78b609_world-of-warcraft-magtheridon-wallsflow-com.mp4", "39ec29f9de_0001-0090-wallsflow-com.mp4", "c5e2113db0_ghost-force-141-call-of-duty-modern-warfare-3-wallsflow-com.mp4", "bae62bb080_ghost-in-modern-warfare-2-wallsflow-com.mp4", "de84320d5e_cyberpunk-2077-girl-bike-wallsflow-com.mp4", "fb2ef3351e_wuthering-waves-phrolova-wallsflow-com.mp4", "842fd95445_zzz-hoshimi-miyabi-wallsflow-com.mp4", "bcf9df71c5_kitsune-girl-gamer-wallsflow-com.mp4", "dc6c5c262b_leon-burning-streets-wallsflow-com.mp4", "bc12c31b93_honkai-star-rail-sparxie-wallsflow-com.mp4", "20702903c6_gta-vi-welcome-to-vice-city-wallsflow-com.mp4", "dl/4k/10630/", "dl/4k/10615/", "dl/4k/10587/", "dl/4k/10594/", "dl/4k/10585/", "dl/4k/10584/", "dl/4k/10544/", "dl/4k/10569/", "dl/4k/10504/", "dl/4k/10519/", "dl/4k/10494/", "dl/4k/10495/", "dl/4k/9299/", "dl/4k/10366/", "dl/4k/10383/", "dl/4k/10446/", "dl/4k/10393/", "dl/4k/10466/", "dl/4k/10443/", "dl/4k/10439/", "dl/4k/10434/", "dl/4k/10424/", "dl/4k/10423/", "dl/4k/10405/", "dl/4k/10403/", "dl/4k/10385/", "dl/4k/10357/", "dl/4k/10345/", "dl/4k/10353/", "dl/4k/10341/", "dl/4k/10330/", "dl/4k/10246/", "dl/4k/10268/", "dl/4k/10293/", "dl/4k/10282/", "dl/4k/10321/", "dl/4k/10291/", "dl/4k/10298/", "dl/4k/10290/", "dl/4k/10259/", "dl/4k/10249/", "dl/4k/10227/", "dl/4k/10229/", "dl/4k/10214/", "dl/4k/10192/", "dl/4k/10164/", "dl/4k/10167/", "dl/4k/10115/", "dl/4k/10123/", "dl/4k/10139/", "dl/4k/10136/", "dl/4k/10130/", "dl/4k/10146/", "dl/4k/10147/", "dl/4k/10135/", "dl/4k/10085/", "dl/4k/10095/", "dl/4k/10069/", "dl/4k/10023/", "dl/4k/10012/", "dl/4k/10016/", "dl/4k/10007/", "dl/4k/9982/", "dl/4k/9981/", "dl/4k/9928/", "dl/4k/9968/", "dl/4k/9162/", "dl/4k/9946/", "dl/4k/9930/", "dl/4k/9922/", "dl/4k/9900/", "dl/4k/9901/", "dl/4k/9867/", "dl/4k/9891/", "dl/4k/9874/", "dl/4k/9863/", "dl/4k/9851/", "dl/4k/9779/", "dl/4k/9852/", "dl/4k/9826/", "dl/4k/9848/", "dl/4k/9816/", "dl/4k/9790/", "dl/4k/9759/", "dl/4k/9749/", "dl/4k/9715/", "dl/4k/9717/", "dl/4k/9709/", "dl/4k/9508/", "dl/4k/10655/", "dl/4k/10658/", "dl/4k/10654/", "dl/4k/10651/", "dl/4k/10650/", "dl/4k/10652/", "dl/4k/10647/", "dl/4k/10625/", "dl/4k/10574/", "dl/4k/10550/", "dl/4k/10539/", "dl/4k/10472/", "dl/4k/10367/", "dl/4k/10532/", "dl/4k/10534/", "dl/4k/10536/", "dl/4k/10515/", "dl/4k/10486/", "dl/4k/10372/", "dl/4k/10450/", "dl/4k/10425/", "dl/4k/10430/", "dl/4k/10407/", "dl/4k/10346/", "dl/4k/10319/", "dl/4k/10315/", "dl/4k/10261/", "dl/4k/10184/", "dl/4k/10187/", "dl/4k/10189/", "dl/4k/10181/", "dl/4k/10168/", "dl/4k/10140/", "dl/4k/10141/", "dl/4k/9195/", "dl/4k/10065/", "dl/4k/10043/", "dl/4k/9990/", "dl/4k/10000/", "dl/4k/9951/", "dl/4k/9931/", "dl/4k/9971/", "dl/4k/9932/", "dl/4k/9972/", "dl/4k/9164/", "dl/4k/9956/", "dl/4k/9937/", "dl/4k/9950/", "dl/4k/9941/", "dl/4k/9936/", "dl/4k/9864/", "dl/4k/9850/", "dl/4k/9849/", "dl/4k/9819/", "dl/4k/9820/", "dl/4k/9785/", "dl/4k/9763/", "dl/4k/9743/", "dl/4k/9747/", "dl/4k/9745/", "dl/4k/9730/", "dl/4k/9731/", "dl/4k/9702/", "dl/4k/9705/", "dl/4k/9711/", "dl/4k/9704/"];
function wallpaperAllowed(k) {
    if(!k) return false;
    if(/^https:\/\//.test(k)) return !REMOVED_WALLPAPERS.some(function(f) { return k.indexOf(f) !== -1; });
    return !!wallpaperRegistry[k];
}
if(!wallpaperAllowed(sysConfig.homeWallpaper)) sysConfig.homeWallpaper = DEFAULT_HOME_WALLPAPER;
if(!wallpaperAllowed(sysConfig.lockWallpaper)) sysConfig.lockWallpaper = 'green';
if(!sysConfig.cloak) sysConfig.cloak = 'none';

// Pause or resume the video wallpapers to match the "Optimized Background" setting.
function applySystemSettings() {
    let bV = document.getElementById('bg-video');
    let lV = document.getElementById('lock-video');
    let lockOn = document.getElementById('lock-screen').classList.contains('active');
    if(sysConfig.optBg) {
        if(bV) bV.pause();
        if(lV) lV.pause();
    } else {
        if(bV && isDesktopActive && bV.style.display !== 'none') bV.play().catch(function(e){});
        if(lV && lockOn && lV.style.display !== 'none') lV.play().catch(function(e){});
    }
}

window.updateSysSetting = function(key, value) {
    sysConfig[key] = value;
    localStorage.setItem('nebula_sys_config', JSON.stringify(sysConfig));
    if(key === 'optBg') applySystemSettings();
    if(key === 'wpLoop') updateWallpaperLoop();
    if(window.nebulaApplySettings) window.nebulaApplySettings(key);
};

var cloaks = {
    none: {title: "Nebula-OS", icon: ""},
    google: {title: "Google", icon: "https://www.google.com/favicon.ico"},
    drive: {title: "My Drive - Google Drive", icon: "https://ssl.gstatic.com/images/branding/product/1x/drive_2020q4_32dp.png"},
    canvas: {title: "Dashboard", icon: "https://du11hjcvx0uqb.cloudfront.net/br/dist/images/favicon-e10d657a73.ico"},
    classroom: {title: "Classes", icon: "https://ssl.gstatic.com/classroom/favicon.png"}
};

window.updateCloak = function(key) {
    sysConfig.cloak = key;
    localStorage.setItem('nebula_sys_config', JSON.stringify(sysConfig));
    applyCloak();
};

// The browser tab belongs to the top page. When Nebula is opened through nebula.svg the OS runs
// in a frame inside that SVG, so the cloak has to change the SVG's title and icon, not ours.
function cloakDocs() {
    var docs = [document];
    try { if(window.top !== window && window.top.document) docs.push(window.top.document); } catch(e) {}
    return docs;
}
function setTabLook(doc, title, icon) {
    var root = doc.documentElement;
    if(!root) return;
    var XHTML = 'http://www.w3.org/1999/xhtml';
    if(root.namespaceURI === 'http://www.w3.org/2000/svg') {
        // An SVG page takes its tab title from a <title> right inside the <svg>.
        var t = null;
        for(var i = 0; i < root.children.length; i++) if(root.children[i].localName === 'title') t = root.children[i];
        if(!t) { t = doc.createElementNS('http://www.w3.org/2000/svg', 'title'); root.insertBefore(t, root.firstChild); }
        if(t.textContent !== title) t.textContent = title;
    } else if(doc.title !== title) {
        doc.title = title;
    }
    var old = doc.querySelectorAll("link[rel*='icon']");
    var same = icon && old.length === 1 && old[0].getAttribute('href') === icon;
    if(same) return;
    for(var j = 0; j < old.length; j++) old[j].remove();
    if(!icon) return;
    var n = doc.createElementNS(XHTML, 'link');
    n.setAttribute('rel', 'icon');
    n.setAttribute('href', icon);
    (doc.head || root).appendChild(n);
}
function applyCloak() {
    var k = sysConfig.cloak || 'none';
    var sel = cloaks[k] || cloaks.none;
    var title = k === 'none' ? 'Nebula-OS' : sel.title;
    var icon = k === 'none' ? '' : sel.icon;
    cloakDocs().forEach(function(d) { try { setTabLook(d, title, icon); } catch(e) {} });
}
setInterval(applyCloak, 2000);

var isDesktopActive = false;
var highestZ = 500;
var activeWindowId = null;
var isMediaPlaying = false;
var isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
var activeCtxId = null;

if(isMobile) {
    var mobWarn = document.getElementById('mobile-warning');
    if(mobWarn && mobWarn.showModal) mobWarn.showModal();
    else if(mobWarn) mobWarn.style.display = 'flex';
    
    var lastTap = 0;
    document.addEventListener('touchstart', function(e) {
        let t = new Date().getTime();
        let tl = t - lastTap;
        if(tl < 500 && tl > 0) {
            if(mobWarn && mobWarn.close) mobWarn.close();
            else if(mobWarn) mobWarn.style.display = 'none';
        }
        lastTap = t;
    });
}

async function loadDynamicResources() {
    renderUI();
    initWallpapers();
    setupAppContextMenu();
}

window.onbeforeunload = function(e) {
    if(sysConfig.redirectConfirm) {
        let msg = "Are you sure you want to leave? This helps block GoGuardian redirects.";
        e.returnValue = msg;
        return msg;
    }
};

document.addEventListener("DOMContentLoaded", function() {
    applyCloak();
    loadDynamicResources();
    showLockScreen();
    loadDesktop();
    updateSidebarData();
});

function renderUI() {
    let dock = document.getElementById('dock-container');
    let dHTML = '<div class="dock-item" onclick="toggleStartMenu()"><img src="https://missionsupport.archden.org/wp-content/uploads/2022/02/windows11-icon.png"></div><div class="dock-sep"></div><div class="dock-item" onclick="toggleAppDrawer()"><svg width="24" height="24" viewBox="0 0 24 24" fill="#aaa"><path d="M4 4h4v4H4zm6 0h4v4h-4zm6 0h4v4h-4zM4 10h4v4H4zm6 0h4v4h-4zm6 0h4v4h-4zM4 16h4v4H4zm6 0h4v4h-4zm6 0h4v4h-4z"/></svg></div><div class="dock-sep"></div>';
    
    let pGrid = document.getElementById('pinned-grid');
    let pHTML = '';
    
    for(let id in APPS) {
        if(APPS[id].pinned) {
            dHTML += '<div class="dock-item" data-id="'+id+'" onmousedown="DragSystem.start(event,this,\'dock\',\''+id+'\')" onclick="toggleApp(\''+id+'\')" oncontextmenu="openDockCtx(event, \''+id+'\')"><img src="'+APPS[id].icon+'"></div>';
            pHTML += '<div class="pinned-item" onclick="toggleApp(\''+id+'\')"><img src="'+APPS[id].icon+'"><span>'+APPS[id].title+'</span></div>';
        }
    }
    
    // Windows 11 style system tray on the right of the taskbar.
    dHTML += window.trayHTML ? trayHTML() : '';
    dock.innerHTML = dHTML;
    pGrid.innerHTML = pHTML;
    updateTaskbarClock();
    updateTaskbarIndicators();
    if(window.refreshTray) refreshTray();
    populateDrawer();
}

// Taskbar clock (bottom right, like Windows 11).
function updateTaskbarClock() {
    let t = document.getElementById('tb-time'), d = document.getElementById('tb-date');
    if(!t || !d) return;
    let now = new Date();
    t.textContent = now.toLocaleTimeString([], {hour: sysConfig.clock24 ? '2-digit' : 'numeric', minute: '2-digit', hour12: !sysConfig.clock24});
    d.textContent = now.toLocaleDateString();
}
setInterval(updateTaskbarClock, 10000);

// Taskbar app indicators: a short line under open apps, a longer one under the app in front.
function updateTaskbarIndicators() {
    document.querySelectorAll('#dock-container .dock-item[data-id]').forEach(function(el) {
        let w = document.getElementById('win-' + el.dataset.id);
        el.classList.toggle('tb-open', !!w);
        el.classList.toggle('tb-focus', !!w && w.classList.contains('active') && !w.classList.contains('minimized') && activeWindowId === el.dataset.id);
    });
}
new MutationObserver(updateTaskbarIndicators).observe(document.getElementById('windows-layer'), {childList: true, subtree: true, attributes: true, attributeFilter: ['class']});

function openDockCtx(e, id) {
    e.preventDefault(); e.stopPropagation();
    hideAllCtx();
    activeCtxId = id;
    let m = document.getElementById('dock-ctx-menu');
    if(m) {
        m.style.display = 'block';
        m.style.left = e.pageX + 'px';
        m.style.top = e.pageY + 'px';
    }
}

function openDrawerCtx(e, id) {
    e.preventDefault(); 
  e.stopPropagation();
    hideAllCtx();
    activeCtxId = id;
    let m = document.getElementById('drawer-ctx-menu');
    if(m) {
        m.style.display = 'block';
        m.style.left = e.pageX + 'px';
        m.style.top = e.pageY + 'px';
    }
}

document.getElementById('ctx-pin-app').onclick = function() {
    if(activeCtxId && APPS[activeCtxId]) {
        APPS[activeCtxId].pinned = true;
        syncPins();
        renderUI();
    }
    hideAllCtx();
}

document.getElementById('ctx-unpin-app').onclick = function() {
    if(activeCtxId && APPS[activeCtxId]) {
        APPS[activeCtxId].pinned = false;
        syncPins();
        renderUI();
    }
    hideAllCtx();
}

function hideAllCtx() {
    let menus = ['app-context-menu','desktop-context-menu','drawer-ctx-menu','dock-ctx-menu'];
    for(let i=0; i<menus.length; i++) {
        let m = document.getElementById(menus[i]);
        if(m) m.style.display = 'none';
    }
}
document.addEventListener('click', hideAllCtx);

// ---------- Panic key ----------
// Sends the whole tab to google.com right away, with no "Leave site?" box, from the OS or
// from inside any app window.
function nebulaWindows() {
    var list = [];
    function walk(w, depth) {
        try { if(!w.document) return; } catch(e) { return; }
        list.push(w);
        if(depth > 6) return;
        try { for(var i = 0; i < w.frames.length; i++) walk(w.frames[i], depth + 1); } catch(e) {}
    }
    var root = window;
    try { if(window.top.document) root = window.top; } catch(e) {}
    walk(root, 0);
    return list;
}
function panicNow() {
    // Turn off every "Leave site?" handler first (Redirect Confirmation and any app's own).
    nebulaWindows().forEach(function(w) {
        try {
            w.onbeforeunload = null;
            w.addEventListener('beforeunload', function(ev) { ev.stopImmediatePropagation(); }, true);
        } catch(e) {}
    });
    var url = /^https?:\/\/[^\s]+$/i.test(sysConfig.panicUrl || '') ? sysConfig.panicUrl : 'https://www.google.com/';
    try { window.top.location.replace(url); } catch(e) { window.location.replace(url); }
}
function panicKeyDown(e) {
    var k = sysConfig.panicKey;
    if(!k || !e.key || e.key.toLowerCase() !== String(k).toLowerCase()) return;
    var t = e.target;
    if(t && t.id === 'panic-input') return;   // setting the key in Settings
    // While typing in a text box, letters, numbers and spaces are just typing.
    var typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || ''));
    if(typing && /^[a-z0-9 ]$/i.test(e.key)) return;
    e.preventDefault();
    e.stopPropagation();
    panicNow();
}
function hookPanicKey() {
    nebulaWindows().forEach(function(w) {
        try {
            if(w.__nebPanicHooked) return;
            w.__nebPanicHooked = true;
            w.addEventListener('keydown', panicKeyDown, true);
        } catch(e) {}
    });
}
hookPanicKey();
setInterval(hookPanicKey, 1000);   // app windows that open later

function showLockScreen() {
    document.getElementById('lock-screen').classList.add('active');
    let lv = document.getElementById('lock-video');
    if(lv.style.display !== 'none') lv.play().catch(function(e) {});
    updateClock();
}

function showNotification(title, msg, opt) {
    opt = opt || {};
    // Do Not Disturb keeps pop-ups away unless the message is marked urgent.
    if(sysConfig.dnd && !opt.urgent) return;
    let c = document.getElementById('toast-container');
    let t = document.createElement('div');
    t.className = 'toast-notification' + (opt.cls ? ' ' + opt.cls : '');
    t.innerHTML = '<div class="toast-header"><div class="toast-app-info"><div class="toast-icon"><i class="fas ' + (opt.icon || 'fa-bell') + '"></i></div><span>' + (opt.app || 'System') + '</span></div><i class="fas fa-times toast-close"></i></div><div class="toast-title">' + title + '</div><div class="toast-body">' + msg + '</div>';
    c.appendChild(t);
    
    setTimeout(function(){ t.classList.add('show'); }, 100);
    t.onclick = function() {
        t.classList.remove('show');
        setTimeout(function(){ t.remove(); }, 400);
    };
    setTimeout(t.onclick, opt.time || 6000);
}

var welcomeShown = false;
// Sign-in is required. If script/accounts.js didn't load (a network hiccup or a filter),
// the lock screen stays shut and loads it again instead of opening the desktop.
function loadAccountsAgain() {
    if(window.NebulaAccounts || loadAccountsAgain.busy) return;
    loadAccountsAgain.busy = true;
    showNotification('Loading sign-in', 'One moment, then click the lock screen again.', {icon: 'fa-user-lock', app: 'Accounts', time: 4000});
    var s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/gh/lego61109/Nebula-OS@main/script/accounts.js?r=' + Date.now();
    s.onload = function() { loadAccountsAgain.busy = false; if(window.nebulaShowSignIn) nebulaShowSignIn(); };
    s.onerror = function() {
        loadAccountsAgain.busy = false;
        showNotification('Sign-in could not load', 'Check your internet, then click the lock screen to try again.', {icon: 'fa-triangle-exclamation', app: 'Accounts'});
    };
    document.head.appendChild(s);
}
window.unlockSystem = function() {
    if(!window.NebulaAccounts) { loadAccountsAgain(); return; }
    let scr = document.getElementById('lock-screen');
    scr.classList.add('slide-up');
    setTimeout(function() {
        scr.classList.remove('active');
        isDesktopActive = true;
        document.getElementById('lock-video').pause();
        
        if(!sysConfig.optBg) {
            let bV = document.getElementById('bg-video');
            if(bV.style.display !== 'none') bV.play().catch(function(e){});
        }
        if(!welcomeShown) {
            showNotification("Welcome To Nebula V2", "Checkout Settings for FAQ!");
            welcomeShown = true;
        }
    }, 600);
    resetIdle();
};

function applyMediaToElements(url, vidEl, imgEl, isBg) {
    if(!url) return;
    let isImg = url.match(/\.(png|jpg|jpeg|gif)$/i);
    if(isImg) {
        vidEl.style.display = 'none';
        vidEl.pause();
        imgEl.style.display = 'block';
        imgEl.src = url;
    } else {
        imgEl.style.display = 'none';
        vidEl.style.display = 'block';
        // Online wallpapers need the internet; fall back to the built-in one if they fail.
        vidEl.onerror = /^https:/.test(url) ? function() {
            vidEl.onerror = null;
            applyMediaToElements(wallpaperRegistry['CozyFox'].url, vidEl, imgEl, isBg);
        } : null;
        vidEl.src = url;
        vidEl.load();
        if(isBg && isDesktopActive && !sysConfig.optBg) vidEl.play().catch(function(e){});
        if(!isBg && document.getElementById('lock-screen').classList.contains('active')) vidEl.play().catch(function(e){});
    }
}

// A wallpaper setting is either a key of wallpaperRegistry or an online video URL.
function wallpaperUrl(k) {
    if(wallpaperRegistry[k]) return wallpaperRegistry[k].url;
    if(typeof k === 'string' && /^https:\/\//.test(k)) return k;
    return null;
}

function initWallpapers() {
    let bV = document.getElementById('bg-video');
    let bI = document.getElementById('bg-img');
    let lV = document.getElementById('lock-video');
    let lI = document.getElementById('lock-img');
    
    let homeUrl = wallpaperUrl(sysConfig.homeWallpaper);
    let lockUrl = wallpaperUrl(sysConfig.lockWallpaper);
    if(homeUrl) {
        applyMediaToElements(homeUrl, bV, bI, true);
    }
    if(lockUrl) {
        applyMediaToElements(lockUrl, lV, lI, false);
    } else {
        applyMediaToElements("Videos/green.mp4", lV, lI, false);
    }
    
    updateWallpaperLoop();
    let wChk = document.getElementById('wp-loop-chk');
    if(wChk) wChk.checked = sysConfig.wpLoop;
}

function updateWallpaperLoop() {
    let bV = document.getElementById('bg-video');
    let lV = document.getElementById('lock-video');
    if(bV) bV.loop = sysConfig.wpLoop;
    if(lV) lV.loop = sysConfig.wpLoop;
    if(!sysConfig.optBg && isDesktopActive && bV && bV.paused && bV.style.display !== 'none') {
        bV.play().catch(function(e){});
    }
}

function updateClock() {
    let n = new Date();
    let dArr = ['SUNDAY','MONDAY','TUESDAY','WEDNESDAY','THURSDAY','FRIDAY','SATURDAY'];
    let mArr = ['JANUARY','FEBRUARY','MARCH','APRIL','MAY','JUNE','JULY','AUGUST','SEPTEMBER','OCTOBER','NOVEMBER','DECEMBER'];
    
    let h12 = sysConfig.clock24 ? n.getHours().toString().padStart(2, '0') : (n.getHours() % 12 || 12);
    let ampm = sysConfig.clock24 ? '' : (n.getHours() < 12 ? ' AM' : ' PM');
    let min = n.getMinutes().toString().padStart(2, '0');
    let dNum = n.getDate().toString().padStart(2, '0');
    let dName = dArr[n.getDay()];
    let yr = n.getFullYear();
    
    let lDay = document.getElementById('lock-day-large');
    let lDat = document.getElementById('lock-date');
    let lTim = document.getElementById('lock-time');
    let hDay = document.getElementById('lbl-day');
    
    if(lDay) lDay.innerText = dName;
    if(hDay) hDay.innerText = dName;
    if(lDat) lDat.innerText = dNum + ' ' + mArr[n.getMonth()] + ', ' + yr + '.';
    let dash = document.body.classList.contains('theme-console') ? '' : '- ';
    if(lTim) lTim.innerText = dash + h12 + ':' + min + ampm + (dash ? ' -' : '');
}
setInterval(updateClock, 1000);

// ---------- locking when away ----------
// The last time anyone used Nebula is kept in localStorage too, so reloading within the lock time
// goes straight back to the desktop (see script/accounts.js).
var lastActive = Date.now(), lastActiveSaved = 0;
function lockMs() { return sysConfig.idleLock === false ? 0 : (parseInt(sysConfig.idleMins, 10) || 10) * 60000; }
window.nebulaLockMs = lockMs;
function resetIdle() {
    lastActive = Date.now();
    if(isDesktopActive && lastActive - lastActiveSaved > 15000) {
        lastActiveSaved = lastActive;
        try { localStorage.setItem('nebula_last_active', String(lastActive)); } catch(e) {}
    }
}
['mousemove', 'mousedown', 'keydown', 'wheel', 'touchstart'].forEach(function(t) { document.addEventListener(t, resetIdle, {passive: true, capture: true}); });
// Activity inside app windows counts too (where the browser lets us see it).
setInterval(function() {
    nebulaWindows().forEach(function(w) {
        try {
            if(w === window || w.__nebIdleHooked) return;
            w.__nebIdleHooked = true;
            ['mousemove', 'mousedown', 'keydown', 'wheel', 'touchstart'].forEach(function(t) { w.addEventListener(t, resetIdle, {passive: true, capture: true}); });
        } catch(e) {}
    });
}, 2000);
// Movies and YouTube never lock while their window is open (and not minimized).
var NO_LOCK_APPS = ['nebula', 'youtube'];
function watchingVideo() {
    return NO_LOCK_APPS.some(function(id) {
        var w = document.getElementById('win-' + id);
        return w && w.classList.contains('active') && !w.classList.contains('minimized');
    });
}
setInterval(function() {
    let scr = document.getElementById('lock-screen');
    let ms = lockMs();
    if(!ms || scr.classList.contains('active') || !isDesktopActive) return;
    if(isMediaPlaying || watchingVideo()) { resetIdle(); return; }
    if(Date.now() - lastActive >= ms) {
        try { localStorage.setItem('nebula_last_active', '0'); } catch(e) {}
        isDesktopActive = false;
        scr.classList.remove('slide-up');
        scr.classList.add('active');
        document.getElementById('bg-video').pause();
        let lv = document.getElementById('lock-video');
        if(lv.style.display !== 'none') lv.play().catch(function(e){});
    }
}, 5000);

window.launchLastPlayed = function() { toggleApp('files'); };
window.resumeSpotify = function() { toggleApp('term'); };
window.openUpdateLog = function() {
    let u = document.getElementById('update-modal');
    if(u && u.showModal) u.showModal();
    else if(u) u.style.display = 'flex';
};

// The right-side widget panel (Jump Back In / Quick Play / System Status) was removed.
function updateSidebarData() {}

function populateDrawer() {
    let g = document.getElementById('drawer-grid');
    g.innerHTML = '';
    for(let key in APPS) {
        let a = APPS[key];
        let d = document.createElement('div');
        d.className = 'drawer-item';
        d.dataset.id = key;
        d.innerHTML = '<img src="' + a.icon + '" style="pointer-events:none;"><span>' + a.title + '</span>';
        
        d.onmousedown = function(e) { DragSystem.start(e, this, 'drawer', this.dataset.id); };
        d.onclick = function(e) {
            if(!DragSystem.isDragMove) {
                toggleApp(this.dataset.id);
                toggleAppDrawer();
            }
        };
        d.oncontextmenu = function(e) { openDrawerCtx(e, this.dataset.id); }
        g.appendChild(d);
    }
}

function filterDrawer(val) {
    let items = document.querySelectorAll('.drawer-item');
    let q = val.toLowerCase();
    for(let i=0; i<items.length; i++) {
        let txt = items[i].innerText.toLowerCase();
        if(txt.includes(q)) items[i].style.display = 'flex';
        else items[i].style.display = 'none';
    }
}

function toggleAppDrawer() {
    let d = document.getElementById('app-drawer');
    if(d.classList.contains('open')) {
        d.classList.remove('open');
        setTimeout(function(){ d.style.display='none'; }, 300);
    } else {
        d.style.display = 'block';
        setTimeout(function(){ d.classList.add('open'); }, 10);
    }
}

function toggleApp(id) {
    let w = document.getElementById('win-' + id);
    if(w) {
        if(w.classList.contains('minimized')) {
            w.classList.remove('minimized');
            w.classList.add('active');
            w.style.zIndex = ++highestZ;
            activeWindowId = id;
            startImmersiveMode(w);
        } else if(activeWindowId === id) {
            minimizeWindow(id);
        } else {
            w.style.zIndex = ++highestZ;
            activeWindowId = id;
            startImmersiveMode(w);
        }
    } else {
        openWindow(id);
    }
}

function openWindow(id) {
    // YouTube and Nebula AI need Nebula Premium.
    if(NebulaPremium.requiresPremium(id) && !NebulaPremium.isPremium()) {
        NebulaPremium.show((APPS[id] || STORE_CATALOG[id] || {}).title, function() { openWindow(id); });
        return;
    }
    let m = document.getElementById('start-menu');
    if(m) {
        m.classList.remove('open');
        setTimeout(function(){ m.style.display='none'; }, 300);
    }
    
    let layer = document.getElementById('windows-layer');
    let win = document.getElementById('win-' + id);
    
    if(!win) {
        let dat = APPS[id] || {title: 'APP', path: 'about:blank'};
        win = document.createElement('div');
        win.id = 'win-' + id;
        win.className = 'window active header-visible';
        win.style.zIndex = ++highestZ;
        
        let iframeStr = dat.internal ? '<iframe id="frame-' + id + '"></iframe>' : '<iframe id="frame-' + id + '" src="' + dat.path + '"' + ' allow="' + (dat.allow ? dat.allow + '; ' : '') + 'gamepad *" allowfullscreen' + '></iframe>';
        
        win.innerHTML = '<div class="win-header" onmousedown="DragSystem.startWinDrag(event, \'' + id + '\')"><div class="win-title">' + dat.title + '</div><div class="win-controls"><div class="win-btn btn-min" onclick="minimizeWindow(\'' + id + '\')"></div><div class="win-btn btn-close" onclick="closeWindow(\'' + id + '\')"></div></div></div><div class="win-body">' + iframeStr + '</div>';
        
        layer.appendChild(win);
        
        if(dat.internal && id === 'settings') {
            let f = document.getElementById('frame-' + id);
            if(f) {
                let html = `
                <!DOCTYPE html>
                <html>
                <head>
                    <link href="https://fonts.googleapis.com/css2?family=Orbitron:wght@900&family=Rajdhani:wght@400;600;700&display=swap" rel="stylesheet">
                    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css">
                    <style>
                        body { background: #000; color: #fff; font-family: 'Rajdhani', sans-serif; padding: 25px; margin: 0; outline: none; }
                        * { outline: none; -webkit-tap-highlight-color: transparent; }
                        h2 { border-bottom: 2px solid #333; padding-bottom: 10px; font-weight: 700; letter-spacing: 1px; }
                        .setting-card { background: #111; border: 1px solid #333; padding: 15px; border-radius: 10px; margin-bottom: 12px; display: flex; justify-content: space-between; align-items: center; }
                        .setting-text { display: flex; flex-direction: column; }
                        .setting-text b { color: #fff; font-size: 15px; }
                        .setting-text small { color: #888; font-size: 13px; }
                        .switch { position: relative; display: inline-block; width: 40px; height: 20px; }
                        .switch input { opacity: 0; width: 0; height: 0; }
                        .slider { position: absolute; cursor: pointer; inset: 0; background-color: #444; transition: .3s; border-radius: 34px; }
                        .slider:before { position: absolute; content: ""; height: 14px; width: 14px; left: 3px; bottom: 3px; background-color: #fff; transition: .3s; border-radius: 50%; }
                        input:checked + .slider { background-color: var(--acc, #fff); }
                        h3 { color: #888; font-size: 13px; letter-spacing: 2px; text-transform: uppercase; margin: 22px 0 10px; }
                        input:checked + .slider:before { transform: translateX(20px); background-color: #000; }
                        input[type="text"], select { background: #222; color: #fff; border: 1px solid #444; padding: 6px; border-radius: 6px; }
                        input:focus, select:focus { border-color: #888; }
                    </style>
                </head>
                <body>
                    <h2>SETTINGS</h2>
                    <h3>Look &amp; feel</h3>
                    <div class="setting-card">
                        <div class="setting-text"><b>OS Style</b><small>Make the whole OS look like a game console home screen</small></div>
                        <select id="sel-theme" onchange="window.parent.updateSysSetting('osTheme',this.value)">
                            <option value="default">Nebula (default)</option>
                            <option value="xbox">Xbox</option>
                            <option value="playstation">PlayStation</option>
                            <option value="nintendo">Nintendo (white)</option>
                            <option value="nintendo-dark">Nintendo (black)</option>
                        </select>
                    </div>
                    <div class="setting-card">
                        <div class="setting-text"><b>Display Size</b><small>Makes everything bigger or smaller</small></div>
                        <select id="sel-scale" onchange="window.parent.updateSysSetting('uiScale',this.value)">
                            <option value="0.8">80%</option><option value="0.9">90%</option><option value="1">100%</option><option value="1.1">110%</option><option value="1.25">125%</option>
                        </select>
                    </div>
                    <div class="setting-card">
                        <div class="setting-text"><b>24-Hour Clock</b><small>Shows 14:30 instead of 2:30 PM</small></div>
                        <label class="switch"><input type="checkbox" id="chk-24" onchange="window.parent.updateSysSetting('clock24',this.checked)"><span class="slider"></span></label>
                    </div>
                    <div class="setting-card">
                        <div class="setting-text"><b>Snow Effect</b><small>Falling snow on the desktop</small></div>
                        <label class="switch"><input type="checkbox" id="chk-snow" onchange="window.parent.updateSysSetting('noSnow',!this.checked)"><span class="slider"></span></label>
                    </div>
                    <div class="setting-card">
                        <div class="setting-text"><b>Reduce Motion</b><small>Turns off animations (faster on slow PCs)</small></div>
                        <label class="switch"><input type="checkbox" id="chk-motion" onchange="window.parent.updateSysSetting('reduceMotion',this.checked)"><span class="slider"></span></label>
                    </div>
                    <div class="setting-card">
                        <div class="setting-text"><b>FPS Counter</b><small>The frames-per-second box in the corner</small></div>
                        <label class="switch"><input type="checkbox" id="chk-fps" onchange="window.parent.updateSysSetting('hideFps',!this.checked)"><span class="slider"></span></label>
                    </div>
                    <h3>Controller</h3>
                    <div class="setting-card">
                        <div class="setting-text"><b>Controller Support</b><small>Use an Xbox, PlayStation or Switch controller: left stick moves a cursor, A clicks, B goes back, Home goes home</small></div>
                        <label class="switch"><input type="checkbox" id="chk-pad" onchange="window.parent.updateSysSetting('padOff',!this.checked)"><span class="slider"></span></label>
                    </div>
                    <div class="setting-card">
                        <div class="setting-text"><b>Cursor Speed</b><small>How fast the stick moves the controller cursor</small></div>
                        <select id="sel-padspeed" onchange="window.parent.updateSysSetting('padSpeed',this.value)">
                            <option value="0.6">Slow</option><option value="1">Normal</option><option value="1.5">Fast</option><option value="2.2">Very fast</option>
                        </select>
                    </div>
                    <h3>Notifications</h3>
                    <div class="setting-card">
                        <div class="setting-text"><b>Do Not Disturb</b><small>Hides pop-up notifications</small></div>
                        <label class="switch"><input type="checkbox" id="chk-dnd" onchange="window.parent.updateSysSetting('dnd',this.checked)"><span class="slider"></span></label>
                    </div>
                    <div class="setting-card">
                        <div class="setting-text"><b>Battery Alerts</b><small>Pop-ups when the battery gets low</small></div>
                        <label class="switch"><input type="checkbox" id="chk-bat" onchange="window.parent.updateSysSetting('batAlerts',this.checked)"><span class="slider"></span></label>
                    </div>
                    <h3>System &amp; privacy</h3>
                    <div class="setting-card">
                        <div class="setting-text"><b>Optimized Background</b><small>Disables video background</small></div>
                        <label class="switch"><input type="checkbox" id="chk-bg" onchange="window.parent.updateSysSetting('optBg',this.checked)"><span class="slider"></span></label>
                    </div>
                    <div class="setting-card">
                        <div class="setting-text"><b>Lock Screen</b><small>Locks after you are away this long. Never while Movies or YouTube is open.</small></div>
                        <select id="sel-idle" onchange="window.parent.updateSysSetting('idleLock',this.value!=='never'); if(this.value!=='never') window.parent.updateSysSetting('idleMins',this.value)">
                            <option value="10">10 minutes</option><option value="15">15 minutes</option><option value="30">30 minutes</option><option value="60">1 hour</option><option value="120">2 hours</option><option value="never">Never</option>
                        </select>
                    </div>
                    <div class="setting-card">
                        <div class="setting-text"><b>Redirect Confirmation</b><small>Helps Protect Against GoGuardian tracking!</small></div>
                        <label class="switch"><input type="checkbox" id="chk-redir" onchange="window.parent.updateSysSetting('redirectConfirm',this.checked)"><span class="slider"></span></label>
                    </div>
                    <div class="setting-card">
                        <div class="setting-text"><b>Tab Cloaking</b><small>Disguises OS as another site</small></div>
                        <select id="cloak-select" onchange="window.parent.updateCloak(this.value)">
                            <option value="none">None (Nebula-OS)</option>
                            <option value="google">Google</option>
                            <option value="drive">Google Drive</option>
                            <option value="canvas">Canvas</option>
                            <option value="classroom">Google Classroom</option>
                        </select>
                    </div>
                    <div class="setting-card">
                        <div class="setting-text"><b>Panic Key</b><small>Instant site redirection shortcut</small></div>
                        <input type="text" id="panic-input" maxlength="1" style="width:40px; text-align:center; font-weight:bold; font-size:16px;" onkeydown="if(event.key.length===1){this.value=event.key;event.preventDefault();window.parent.updateSysSetting('panicKey',event.key);}">
                    </div>
                    <div class="setting-card">
                        <div class="setting-text"><b>Panic Site</b><small>Where the panic key sends you</small></div>
                        <input type="text" id="panic-url" placeholder="https://www.google.com/" style="width:230px" onchange="var v=this.value.trim();if(v&&!/^https?:\\/\\//i.test(v))v='https://'+v;this.value=v;window.parent.updateSysSetting('panicUrl',v)">
                    </div>
                    <div class="setting-card">
                        <div class="setting-text"><b>Reset Settings</b><small>Puts every setting on this page back to normal</small></div>
                        <button id="btn-reset" style="background:#222;color:#fff;border:1px solid #555;padding:7px 14px;border-radius:6px;cursor:pointer;font-family:inherit;font-weight:700" onclick="if(confirm('Reset all settings?')){window.parent.resetSysSettings();location.reload();}">Reset</button>
                    </div>
                    <script>
                        var prefs = window.parent.sysConfig;
                        document.getElementById('chk-bg').checked = prefs.optBg;
                        document.getElementById('chk-redir').checked = prefs.redirectConfirm;
                        document.getElementById('cloak-select').value = prefs.cloak || 'none';
                        document.getElementById('panic-input').value = prefs.panicKey;
                        document.getElementById('sel-theme').value = prefs.osTheme || 'default';
                        document.getElementById('sel-scale').value = prefs.uiScale || '1';
                        document.getElementById('chk-24').checked = !!prefs.clock24;
                        document.getElementById('chk-snow').checked = !prefs.noSnow;
                        document.getElementById('chk-motion').checked = !!prefs.reduceMotion;
                        document.getElementById('chk-fps').checked = !prefs.hideFps;
                        document.getElementById('chk-dnd').checked = !!prefs.dnd;
                        document.getElementById('chk-bat').checked = prefs.batAlerts !== false;
                        document.getElementById('sel-idle').value = prefs.idleLock === false ? 'never' : (prefs.idleMins || '10');
                        document.getElementById('panic-url').value = prefs.panicUrl || '';
                        document.getElementById('chk-pad').checked = prefs.padOff !== true;
                        document.getElementById('sel-padspeed').value = prefs.padSpeed || '1';
                        var acc = {xbox:'#107c10', playstation:'#0070d1', nintendo:'#e60012', 'nintendo-dark':'#e60012'}[prefs.osTheme];
                        if(acc) document.documentElement.style.setProperty('--acc', acc);
                    <\/script>
                </body>
                </html>`;
                f.srcdoc = html;
            }
        }
    } else {
        win.classList.remove('minimized');
        win.classList.add('active');
        win.style.zIndex = ++highestZ;
    }
    
    activeWindowId = id;
    startImmersiveMode(win);
}

function closeWindow(id) {
    let w = document.getElementById('win-' + id);
    if(w) w.remove();
    if(activeWindowId === id) activeWindowId = null;
    endImmersiveMode();
}

function minimizeWindow(id) {
    let w = document.getElementById('win-' + id);
    if(w) {
        w.classList.add('minimized');
        w.classList.remove('active');
        if(activeWindowId === id) activeWindowId = null;
    }
    endImmersiveMode();
}

function startImmersiveMode(win) {
    // The taskbar stays on screen; apps fill the space above it.
    win.classList.remove('header-visible');
}

function endImmersiveMode() {
    let aw = document.querySelectorAll('.window.active:not(.minimized)');
    if(aw.length === 0) {
        document.getElementById('dock-container').classList.remove('dock-hidden');
        activeWindowId = null;
    } else {
        let t = aw[aw.length - 1];
        activeWindowId = t.id.replace('win-', '');
        t.style.zIndex = ++highestZ;
        startImmersiveMode(t);
    }
}

var dockTimer;
var dEl = document.getElementById('dock-container');
document.getElementById('bottom-trigger').addEventListener('mouseenter', function() {
    dEl.classList.remove('dock-hidden');
    clearTimeout(dockTimer);
});
dEl.addEventListener('mouseleave', function() {
    let aw = document.querySelectorAll('.window.active:not(.minimized)');
    if(aw.length > 0) {
        dockTimer = setTimeout(function() {
            // Only hide if an app is still open full screen (it may have been closed meanwhile).
            // The taskbar no longer hides.
        }, 1000);
    }
});
dEl.addEventListener('mouseenter', function() { clearTimeout(dockTimer); });

document.getElementById('top-trigger').addEventListener('mouseenter', function() {
    if(activeWindowId) {
        let w = document.getElementById('win-' + activeWindowId);
        if(w && !w.classList.contains('minimized')) w.classList.add('header-visible');
    }
});

document.addEventListener('mouseover', function(e) {
    if(e.target.closest('.win-header')) {
        if(activeWindowId) {
            let w = document.getElementById('win-' + activeWindowId);
            if(w) w.classList.add('header-visible');
        }
    } else if(activeWindowId && !e.target.closest('#top-trigger')) {
        let w = document.getElementById('win-' + activeWindowId);
        if(w) w.classList.remove('header-visible');
    }
});

var desktopLayout = JSON.parse(localStorage.getItem('nebula_desktop_v2')) || [];
// Folders are gone: their apps come back out as separate icons. Drop apps that no longer exist,
// then snap every icon into the grid.
(function() {
    let flat = [], seen = {};
    desktopLayout.forEach(function(item) {
        let ids = item.type === 'folder' ? (item.apps || []) : [item.id];
        ids.forEach(function(id) {
            if(!APPS[id] || seen[id]) return;
            seen[id] = true;
            flat.push({type: 'app', id: id, x: item.x || 0, y: item.y || 0, customIcon: item.type === 'folder' ? undefined : item.customIcon, customName: item.type === 'folder' ? undefined : item.customName, hideName: item.hideName});
        });
    });
    desktopLayout = [];
    flat.forEach(function(item) {
        let k = deskCellOf(item.x, item.y);
        k = deskNearestFree(k.c, k.r, -1);
        deskPlace(item, k.c, k.r);
        desktopLayout.push(item);
    });
    localStorage.setItem('nebula_desktop_v2', JSON.stringify(desktopLayout));
})();

// Default apps: Account, Nebula Store and Settings start on both the taskbar and the desktop.
// Done once per account, so anyone who removes them later keeps them removed.
(function() {
    if(localStorage.getItem('nebula_defaults_v1')) return;
    ['account', 'store', 'settings'].forEach(function(id) {
        if(!APPS[id]) return;
        APPS[id].pinned = true;
        addDesktopShortcut(id);
    });
    syncPins();
    localStorage.setItem('nebula_defaults_v1', '1');
})();

function saveDesktop() {
    localStorage.setItem('nebula_desktop_v2', JSON.stringify(desktopLayout));
    loadDesktop();
}

function loadDesktop() {
    let c = document.getElementById('desktop-area');
    let ex = document.querySelectorAll('.desktop-app');
    for(let j=0; j<ex.length; j++) ex[j].remove();
    
    desktopLayout.forEach(function(item, idx) {
        let d = document.createElement('div');
        d.className = 'desktop-app';
        d.style.left = item.x + 'px';
        d.style.top = item.y + 'px';
        d.setAttribute('data-idx', idx);
        
        if(item.type === 'folder') {
            let gHTML = '<div class="d-folder-grid">';
            let mx = item.apps.slice(0, 4);
            mx.forEach(function(a) {
                if(APPS[a]) gHTML += '<img src="' + APPS[a].icon + '">';
            });
            gHTML += '</div>';
            if(!item.hideName) gHTML += '<div class="d-label">' + (item.customName || 'Folder') + '</div>';
            
            d.innerHTML = gHTML;
            d.onclick = function(ev) {
                if(DragSystem.isDragMove) return;
                ev.stopPropagation();
                if(!this.classList.contains('expanded-folder')) {
                    closeAllFolders();
                    expandFolder(this, item, idx);
                }
            };
        } else {
            let a = APPS[item.id];
            if(a) {
                let iSrc = item.customIcon || a.icon;
                let lbl = item.customName || a.title;
                let h = '<img src="' + iSrc + '" class="d-icon">';
                if(!item.hideName) h += '<div class="d-label">' + lbl + '</div>';
                d.innerHTML = h;
                d.ondblclick = function(ev) { ev.stopPropagation(); toggleApp(item.id); };
            }
        }
        
        d.onmousedown = function(ev) {
            ev.stopPropagation();
            if(ev.button === 0) DragSystem.start(ev, d, 'desktop', idx);
        };
        
        d.oncontextmenu = function(ev) {
            ev.preventDefault(); ev.stopPropagation();
            hideAllCtx();
            let m = document.getElementById('app-context-menu');
            if(m) {
                m.style.display = 'block';
                m.style.left = ev.pageX + 'px';
                m.style.top = ev.pageY + 'px';
                m.setAttribute('data-target-idx', idx);
            }
        };
        
        c.appendChild(d);
    });
}

function expandFolder(el, dat, idx) {
    el.classList.add('expanded-folder');
    
    let h = '<div class="folder-header">' + (dat.customName || 'Folder') + ' <i class="fas fa-times" onclick="closeAllFolders(event)"></i></div>';
    h += '<div class="folder-grid-expanded">';
    for(let k=0; k<dat.apps.length; k++) {
        let aId = dat.apps[k];
        let info = APPS[aId];
        if(info) {
            h += '<div class="f-app" onclick="event.stopPropagation(); toggleApp(\'' + aId + '\')"><img src="' + info.icon + '"><span>' + info.title + '</span></div>';
        }
    }
    h += '</div>';
    el.innerHTML = h;
    
    setTimeout(function() {
        let rect = el.getBoundingClientRect();
        let sibs = document.querySelectorAll('.desktop-app:not(.expanded-folder)');
        for(let s=0; s<sibs.length; s++) {
            let sib = sibs[s];
            let sr = sib.getBoundingClientRect();
            if(!(rect.right < sr.left || rect.left > sr.right || rect.bottom < sr.top || rect.top > sr.bottom)) {
                let push = (rect.bottom - sr.top) + 20;
                sib.style.transform = 'translateY(' + push + 'px)';
                sib.setAttribute('data-pushed', 'true');
            }
        }
    }, 50);
}

function closeAllFolders(ev) {
    if(ev) ev.stopPropagation();
    let op = document.querySelectorAll('.expanded-folder');
    if(op.length === 0) return;
    
    for(let i=0; i<op.length; i++) op[i].classList.remove('expanded-folder');
    
    let push = document.querySelectorAll('.desktop-app[data-pushed="true"]');
    for(let j=0; j<push.length; j++) {
        push[j].style.transform = '';
        push[j].removeAttribute('data-pushed');
    }
    setTimeout(loadDesktop, 250);
}

function setupAppContextMenu() {
    let m = document.getElementById('app-context-menu');
    if(!m) return;
    m.innerHTML = `
        <li class="ctx-item" id="ctx-rename" role="menuitem" tabindex="0"><i class="fas fa-edit fa-fw" aria-hidden="true"></i> Rename</li>
        <li class="ctx-item" id="ctx-hidename" role="menuitem" tabindex="0"><i class="fas fa-eye-slash fa-fw" aria-hidden="true"></i> Toggle Name</li>
        <li class="ctx-item" id="ctx-changeicon" role="menuitem" tabindex="0"><i class="fas fa-image fa-fw" aria-hidden="true"></i> Change Icon</li>
        <li class="ctx-separator" role="separator"></li>
        <li class="ctx-item" id="ctx-delete" role="menuitem" tabindex="0"><i class="fas fa-trash fa-fw" style="color:#aaa;" aria-hidden="true"></i> Remove</li>
    `;
    
    document.getElementById('ctx-rename').onclick = function() {
        let i = m.getAttribute('data-target-idx');
        let nm = prompt("Enter new name:", desktopLayout[i].customName || "");
        if(nm !== null) {
            desktopLayout[i].customName = nm.trim() === "" ? "App" : nm;
            saveDesktop();
        }
        m.style.display = 'none';
    };
    
    document.getElementById('ctx-hidename').onclick = function() {
        let i = m.getAttribute('data-target-idx');
        desktopLayout[i].hideName = !desktopLayout[i].hideName;
        saveDesktop();
        m.style.display = 'none';
    };
    
    document.getElementById('ctx-changeicon').onclick = function() {
        let i = m.getAttribute('data-target-idx');
        let url = prompt("Enter image URL for custom icon:");
        if(url) {
            desktopLayout[i].customIcon = url;
            saveDesktop();
        }
        m.style.display = 'none';
    };
    
    document.getElementById('ctx-delete').onclick = function() {
        let i = m.getAttribute('data-target-idx');
        desktopLayout.splice(i, 1);
        saveDesktop();
        m.style.display = 'none';
    };
}

document.addEventListener('contextmenu', function(e) {
    let ids = ['desktop-area', 'windows-layer', 'bg-video', 'bg-img', 'snow-fx', 'right-sidebar'];
    if(ids.includes(e.target.id) || e.target.tagName === 'BODY' || e.target.closest('#right-sidebar')) {
        e.preventDefault();
        hideAllCtx();
        let m = document.getElementById('desktop-context-menu');
        if(m) {
            m.style.display = 'block';
            let x = e.pageX, y = e.pageY;
            if(x + 200 > window.innerWidth) x = window.innerWidth - 200;
            if(y + 100 > window.innerHeight) y = window.innerHeight - 100;
            m.style.left = x + 'px';
            m.style.top = y + 'px';
        }
    }
});

var DragSystem = {
    dragging: false, startPos: {x:0,y:0}, sourceType: null, sourceEl: null,
    idx: null, appId: null, proxy: document.getElementById('drag-proxy'),
    pImg: document.getElementById('proxy-img'), badge: document.getElementById('folder-badge'),
    
    init: function() {
        window.addEventListener('mousemove', e => this.move(e));
        window.addEventListener('mouseup', e => this.end(e));
    },
    
    start: function(e, el, type, id) {
        this.startPos = {x: e.clientX, y: e.clientY};
        this.sourceType = type; this.sourceEl = el; this.isDragMove = false;
        if(type === 'drawer' || type === 'dock') this.appId = id;
        else if(type === 'desktop') { this.idx = id; this.sourceEl.style.opacity = '0.5'; }
    },
    
    startWinDrag: function(e, id) {
        this.startPos = {x: e.clientX, y: e.clientY};
        this.sourceType = 'window'; this.sourceEl = document.getElementById('win-' + id);
        this.isDragMove = false;
    },
    
    move: function(e) {
        if(!this.sourceEl) return;
        let dx = Math.abs(e.clientX - this.startPos.x);
        let dy = Math.abs(e.clientY - this.startPos.y);
        
        if(dx > 3 || dy > 3) {
            this.dragging = true; this.isDragMove = true;
            if(this.sourceType === 'desktop' || this.sourceType === 'drawer' || this.sourceType === 'dock') {
                if(this.sourceType === 'drawer') toggleAppDrawer();
                this.proxy.style.display = 'block';
                this.proxy.style.left = (e.clientX - 25) + 'px';
                this.proxy.style.top = (e.clientY - 25) + 'px';
                
                if(this.sourceType === 'drawer' || this.sourceType === 'dock') {
                    if(APPS[this.appId]) this.pImg.src = APPS[this.appId].icon;
                } else {
                    let itm = desktopLayout[this.idx];
                    if(itm.type === 'app') {
                        if(APPS[itm.id]) this.pImg.src = APPS[itm.id].icon;
                    } else {
                        this.pImg.src = '';
                        this.badge.style.display = 'flex';
                        this.badge.innerText = itm.apps.length;
                    }
                }
            }
        }
    },
    
    end: function(e) {
        if(!this.sourceEl) return;
        if(!this.isDragMove && this.sourceType === 'desktop') { this.reset(); return; }
        if(!this.dragging) { this.reset(); return; }
        
        if(this.sourceType === 'desktop' || this.sourceType === 'drawer' || this.sourceType === 'dock') {
            // Snap to the grid cell under the icon; if it is taken, use the closest free one. No folders.
            let skip = this.sourceType === 'desktop' ? +this.idx : -1;
            if(e.clientY > window.innerHeight - 80) {
                if(this.sourceType === 'desktop') desktopLayout.splice(this.idx, 1);
            } else {
                let k = deskCellOf(e.clientX - 40, e.clientY - 40);
                k = deskNearestFree(k.c, k.r, skip);
                if(this.sourceType === 'drawer' || this.sourceType === 'dock') {
                    if(!desktopLayout.some(function(it) { return it.id === this.appId; }, this)) {
                        let item = {type: 'app', id: this.appId};
                        deskPlace(item, k.c, k.r);
                        desktopLayout.push(item);
                    }
                } else {
                    deskPlace(desktopLayout[this.idx], k.c, k.r);
                }
            }
            saveDesktop();
        }
        this.reset();
    },
    
    reset: function() {
        this.dragging = false;
        if(this.sourceEl) this.sourceEl.style.opacity = '1';
        this.sourceEl = null;
        this.proxy.style.display = 'none';
        this.badge.style.display = 'none';
    }
};
DragSystem.init();

window.toggleDesktopSize = function(l) {
    if(l) document.getElementById('desktop-area').classList.add('desktop-large-mode');
    else document.getElementById('desktop-area').classList.remove('desktop-large-mode');
    document.getElementById('desktop-context-menu').style.display = 'none';
};

var unlockedWallpapers = JSON.parse(localStorage.getItem('nebula_unlocked_wp')) || ['default'];
window.wpMode = 'both';

function setWallpaper(k, noti=false) {
    let d = wallpaperRegistry[k];
    if(!d) return;
    
    if(noti && d.locked && !unlockedWallpapers.includes(d.id)) {
        unlockedWallpapers.push(d.id);
        localStorage.setItem('nebula_unlocked_wp', JSON.stringify(unlockedWallpapers));
        alert("Wallpaper: [ " + d.name + " ] Unlocked.");
    }
    
    if(window.wpMode === 'home' || window.wpMode === 'both') {
        let bV = document.getElementById('bg-video');
        let bI = document.getElementById('bg-img');
        applyMediaToElements(d.url, bV, bI, true);
        updateSysSetting('homeWallpaper', k);
    }
    
    if(window.wpMode === 'lock' || window.wpMode === 'both') {
        let lV = document.getElementById('lock-video');
        let lI = document.getElementById('lock-img');
        applyMediaToElements(d.url, lV, lI, false);
        updateSysSetting('lockWallpaper', k);
    }
    
    updateWallpaperLoop();
    openWallpaperMenu();
}

function openWallpaperMenu() {
    let m = document.getElementById('wallpaper-menu');
    let gu = document.getElementById('wp-grid-unlocked');
    let gl = document.getElementById('wp-grid-locked');
    if(!m) return;
    
    if(m.showModal) m.showModal();
    else m.style.display = 'flex';
    m.classList.add('open');
    
    gu.innerHTML = '';
    gl.innerHTML = '';
    
    for(let k in wallpaperRegistry) {
        let d = wallpaperRegistry[k];
        let ul = !d.locked || unlockedWallpapers.includes(d.id);
        let c = document.createElement('div');
        c.className = "wp-card " + (ul ? "" : "wp-locked");
        
        if(ul) {
            let mHtml = "";
            if(d.url.match(/\.(png|jpg|jpeg|gif)$/i)) mHtml = '<img src="' + d.url + '" alt="wp">';
            else mHtml = '<video src="' + d.url + '" preload="auto" playsinline muted loop onmouseover="this.play()" onmouseout="this.pause()"></video>';
            
            c.innerHTML = mHtml + '<div class="wp-info">' + d.name + '</div>';
            c.setAttribute('data-key', k);
            c.onclick = function() {
                setWallpaper(this.getAttribute('data-key'));
                let crds = document.querySelectorAll('.wp-card');
                for(let j=0; j<crds.length; j++) crds[j].classList.remove('active-wp');
                this.classList.add('active-wp');
            };
            gu.appendChild(c);
        } else {
            c.innerHTML = '<div class="wp-info"><i class="fas fa-lock"></i></div>';
            gl.appendChild(c);
        }
    }
    
    let chk = document.getElementById('wp-loop-chk');
    if(chk) {
        chk.checked = sysConfig.wpLoop;
        chk.onchange = e => updateSysSetting('wpLoop', e.target.checked);
    }
}

var sInp = document.getElementById('start-search-input');
if(sInp) {
    sInp.addEventListener('keydown', function(e) {
        if(e.key === 'Enter') {
            let q = this.value.trim();
            if(wallpaperRegistry[q]) {
                setWallpaper(q, true);
                this.value = "";
                this.blur();
            }
        }
    });
}

function toggleStartMenu() {
    let sm = document.getElementById('start-menu');
    if(sm.classList.contains('open')) {
        sm.classList.remove('open');
        setTimeout(function(){ sm.style.display='none'; }, 300);
    } else {
        sm.style.display = 'flex';
        setTimeout(function(){ sm.classList.add('open'); }, 10);
    }
}

document.addEventListener('click', function(e) {
    let sm = document.getElementById('start-menu');
    if(sm && !sm.contains(e.target) && !e.target.closest('.dock-item')) {
        sm.classList.remove('open');
        setTimeout(function(){ sm.style.display='none'; }, 300);
    }
});

var cvsSnow = document.getElementById('snow-fx');
if(cvsSnow) {
    var ctxSnow = cvsSnow.getContext('2d');
    var sW = window.innerWidth, sH = window.innerHeight;
    cvsSnow.width = sW; cvsSnow.height = sH;
    
    var flakes = [];
    for(var f=0; f<30; f++) flakes.push({x: Math.random()*sW, y: Math.random()*sH, r: Math.random()*2, s: Math.random()+0.5});
    
    function drawSnow() {
        if(isDesktopActive) {
            ctxSnow.clearRect(0, 0, sW, sH);
            ctxSnow.fillStyle = "rgba(255,255,255,0.3)";
            for(let i=0; i<flakes.length; i++) {
                let fl = flakes[i];
                ctxSnow.beginPath();
                ctxSnow.arc(fl.x, fl.y, fl.r, 0, Math.PI * 2);
                ctxSnow.fill();
                fl.y += fl.s;
                if(fl.y > sH) fl.y = 0;
            }
        }
        requestAnimationFrame(drawSnow);
    }
    drawSnow();
}

var MODES = ['FAST', 'THINKING', 'LIVE'];
var cMode = 0;
var isCiriActive = false;
var holdTimer = null;
var hasBootCiri = false;
var expectKey = false;
var sStream = null;
var cImgB64 = null;
var cImgMime = null;

function checkApiKey() {
    let st = document.getElementById('status-text');
    let si = document.getElementById('status-icon');
    if(!st) return;
    if(localStorage.getItem('ciri_key')) {
        st.textContent = "Secure"; st.className = "secure";
        si.innerHTML = '<svg class="secure-svg" fill="none" viewBox="0 0 24 24" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path><path d="M9 12l2 2 4-4"></path></svg>';
    } else {
        st.textContent = "Unstable"; st.className = "unstable";
        si.innerHTML = '<svg class="unstable-svg" fill="none" viewBox="0 0 24 24" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>';
    }
}
checkApiKey();

window.autoGrow = function(el) { el.style.height = "5px"; el.style.height = (el.scrollHeight) + "px"; };

window.addEventListener('keydown', function(e) {
    if(e.altKey && (e.code === 'KeyS' || e.key.toLowerCase() === 's')) {
        if(!holdTimer && !isCiriActive) {
            holdTimer = setTimeout(function() {
                document.body.classList.add('ciri-active');
                isCiriActive = true;
                let cInp = document.getElementById('chat-input');
                if(!hasBootCiri) {
                    let bs = document.getElementById('ciri-boot-screen');
                    if(bs) bs.style.display = 'flex';
                    setTimeout(function(){ document.getElementById('boot-ciri-text').classList.add('typing'); }, 300);
                    setTimeout(function(){ document.getElementById('boot-sub-text').classList.add('show'); }, 1100);
                    setTimeout(function() {
                        document.getElementById('boot-loader').style.opacity = '1';
                        setTimeout(function() {
                            document.getElementById('boot-status-text').textContent = "Connection Established.";
                            document.getElementById('boot-spinner').style.display = 'none';
                            setTimeout(function() {
                                bs.style.filter = 'blur(10px)'; bs.style.opacity = '0';
                                setTimeout(function() {
                                    bs.style.display = 'none';
                                    hasBootCiri = true;
                                    if(cInp) cInp.focus();
                                }, 800);
                            }, 1800);
                        }, 1000);
                    }, 2200);
                } else {
                    setTimeout(function(){ if(cInp) cInp.focus(); }, 100);
                }
            }, 2000);
        }
    } else if(e.code === 'Escape' && isCiriActive) {
        closeCiri();
    }
});

window.addEventListener('keyup', function(e) {
    if(e.code === 'KeyS' || e.key.toLowerCase() === 's' || e.key === 'Alt') {
        clearTimeout(holdTimer); holdTimer = null;
    }
});

window.closeCiri = function() {
    document.body.classList.remove('ciri-active');
    isCiriActive = false;
};

var aMedia = null;
var nHide;
var cNoti = document.getElementById('nebula-noti');

function showNoti() {
    if(!cNoti) return;
    cNoti.classList.add('active'); cNoti.classList.remove('minimized');
    let rb = document.getElementById('restore-btn');
    if(rb) rb.classList.remove('visible');
    resetNH();
}

function hideNoti() {
    if(!cNoti) return;
    cNoti.classList.remove('active'); cNoti.classList.remove('minimized');
    let rb = document.getElementById('restore-btn');
    if(rb) rb.classList.remove('visible');
    clearTimeout(nHide);
}

function resetNH() {
    clearTimeout(nHide);
    if(cNoti && cNoti.classList.contains('active') && !cNoti.classList.contains('minimized')) {
        nHide = setTimeout(function() {
            cNoti.classList.add('minimized');
            setTimeout(function(){ let rb = document.getElementById('restore-btn'); if(rb) rb.classList.add('visible'); }, 300);
        }, 5000);
    }
}

if(cNoti) {
    cNoti.addEventListener('mouseenter', function(){ clearTimeout(nHide); });
    cNoti.addEventListener('mouseleave', resetNH);
    let mn = document.getElementById('minimize-noti-btn');
    if(mn) mn.onclick = function() {
        cNoti.classList.add('minimized');
        setTimeout(function(){ let rb = document.getElementById('restore-btn'); if(rb) rb.classList.add('visible'); }, 300);
    };
    let rbtn = document.getElementById('restore-btn');
    if(rbtn) rbtn.onclick = function() {
        this.classList.remove('visible');
        cNoti.classList.remove('minimized');
        resetNH();
    };
    let clbtn = document.getElementById('close-noti-btn');
    if(clbtn) clbtn.onclick = function() {
        if(aMedia) aMedia.pause();
        hideNoti();
    };
}

setInterval(function() {
    let fnd = null;
    let md = document.querySelectorAll('audio, video');
    for(let i=0; i<md.length; i++) {
        let m = md[i];
        if(m.tagName === 'AUDIO' && !m.paused && !m.muted && m.volume > 0) fnd = m;
    }
    
    let ifr = document.querySelectorAll('iframe');
    for(let j=0; j<ifr.length; j++) {
        try {
            let idc = ifr[j].contentDocument || ifr[j].contentWindow.document;
            if(idc) {
                let imd = idc.querySelectorAll('audio, video');
                for(let k=0; k<imd.length; k++) {
                    // Only music shows the player popup; videos (Movies, YouTube) don't.
                    if(imd[k].tagName === 'AUDIO' && !imd[k].paused && !imd[k].muted && imd[k].volume > 0) fnd = imd[k];
                }
            }
        } catch(e) {}
    }
    
    isMediaPlaying = !!fnd;
    if(fnd !== aMedia) {
        if(fnd) { aMedia = fnd; setupM(); showNoti(); }
        else { aMedia = null; hideNoti(); }
    }
    
    if(aMedia) {
        let ct = document.getElementById('current-time');
        if(ct) ct.textContent = fmtT(aMedia.currentTime);
        if(isFinite(aMedia.duration) && aMedia.duration > 0) {
            let pf = document.getElementById('progress-fill');
            if(pf) pf.style.width = ((aMedia.currentTime / aMedia.duration) * 100) + "%";
            let tt = document.getElementById('total-time');
            if(tt) tt.textContent = fmtT(aMedia.duration);
        }
    }
}, 1000);

function setupM() {
    if(!aMedia) return;
    let nt = document.getElementById('noti-title');
    if(nt) nt.innerText = aMedia.title || "Web Media Playing";
    
    let pp = document.getElementById('play-pause');
    if(pp) pp.onclick = function() { aMedia.paused ? aMedia.play() : aMedia.pause(); resetNH(); };
    
    aMedia.addEventListener('play', function() {
        let iPl = document.getElementById('icon-play');
        let iPa = document.getElementById('icon-pause');
        if(iPl) iPl.classList.add('hidden-svg');
        if(iPa) iPa.classList.add('visible-svg');
        showNoti();
    });
    
    aMedia.addEventListener('pause', function() {
        let iPl = document.getElementById('icon-play');
        let iPa = document.getElementById('icon-pause');
        if(iPl) { iPl.classList.remove('hidden-svg'); iPl.classList.add('visible-svg'); }
        if(iPa) { iPa.classList.remove('visible-svg'); iPa.classList.add('hidden-svg'); }
    });
    
    let sb = document.getElementById('skip-back');
    if(sb) sb.onclick = function() { if(isFinite(aMedia.currentTime)) aMedia.currentTime = Math.max(0, aMedia.currentTime - 15); resetNH(); };
    
    let sf = document.getElementById('skip-forward');
    if(sf) sf.onclick = function() { if(isFinite(aMedia.duration) && aMedia.duration > 0) aMedia.currentTime = Math.min(aMedia.duration, aMedia.currentTime + 15); resetNH(); };
    
    let pha = document.getElementById('progress-hit-area');
    if(pha) pha.onclick = function(e) {
        if(isFinite(aMedia.duration) && aMedia.duration > 0) {
            let r = this.getBoundingClientRect();
            let p = (e.clientX - r.left) / r.width;
            aMedia.currentTime = p * aMedia.duration;
        }
        resetNH();
    };
}

function fmtT(s) {
    if(isNaN(s) || !isFinite(s)) return "0:00";
    let m = Math.floor(s / 60);
    let se = Math.floor(s % 60);
    return m + ":" + se.toString().padStart(2, '0');
}

function drawFV() {
    requestAnimationFrame(drawFV);
    let cv = document.getElementById('visualizer');
    if(!cv) return;
    let cx = cv.getContext('2d');
    
    cv.width = cv.parentElement.clientWidth;
    cv.height = 14;
    
    let bL = 32;
    cx.clearRect(0, 0, cv.width, cv.height);
    let bW = (cv.width / bL) * 2;
    let xP = 0;
    
    for(let i=0; i<bL; i++) {
        let bH = aMedia && !aMedia.paused ? (Math.random() * cv.height) : 2;
        cx.fillStyle = "#fff";
        cx.beginPath();
        cx.roundRect(xP, cv.height - bH, bW - 1.5, bH, 2);
        cx.fill();
        xP += bW;
    }
}
drawFV();

var fLT = performance.now();
var fFr = 0;
var fLC = 0;
var fPrev = performance.now();

function chkFps() {
    let nw = performance.now();
    // A long gap between frames means the tab was hidden or the PC was busy for a moment:
    // start a fresh sample instead of counting it as low FPS.
    if(document.hidden || nw - fPrev > 500) { fLT = nw; fFr = 0; }
    fPrev = nw;
    fFr++;
    if(nw - fLT >= 1000) {
        let cFps = Math.round(fFr * 1000 / (nw - fLT));
        let fv = document.getElementById('fps-val');
        if(fv) fv.innerText = cFps;

        if(cFps <= 20) {
            fLC++;
            if(fLC >= 5 && !sysConfig.optBg) {
                // Pause for this session only; it is not saved, so wallpapers move again next time.
                sysConfig.optBg = true;
                let bv = document.getElementById('bg-video');
                let lv = document.getElementById('lock-video');
                if(bv) bv.pause();
                if(lv) lv.pause();
                showNotification("System Optimized", "Low FPS detected. Backgrounds paused.");
            }
        } else {
            fLC = 0;
        }
        
        fFr = 0;
        fLT = nw;
    }
    requestAnimationFrame(chkFps);
}
requestAnimationFrame(chkFps);
