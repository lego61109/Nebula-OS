// ---------- Nebula Premium ($5 one-time) ----------
// YouTube, Nebula AI, every wallpaper and full-length music need Premium.
// Free users get a few wallpapers and 30-second song previews.
//
// How a sale works: the buyer scans the QR code (Cash App $Jdvl23, $5), then sends the
// payment screenshot on Discord, and you send them an unlock code. Cash App cannot tell
// this page that a payment went through, so the code is what unlocks Premium.
//
// To make a new unlock code, pick a code (for example NEBULA-ABCD-1234) and run:
//   node -e "console.log(require('crypto').createHash('sha256').update('NEBULA-ABCD-1234').digest('hex'))"
// then add the printed hash to PREMIUM_CODE_HASHES below. Only the hash is stored here,
// so the codes themselves are not readable in the page source.
// Note: everything runs in the browser, so someone who edits the page can get around it.
var PREMIUM_CODE_HASHES = [
    'cf1f7d55a41e5e8736e09e9eb329cbbf9238b80d11d0f2ad4ec6201848ed9f94'
];
var PREMIUM_PRICE = '$5';
var PREMIUM_CASHTAG = '$Jdvl23';
var PREMIUM_PAY_URL = 'https://cash.app/$Jdvl23/5';
var PREMIUM_DISCORD = 'https://discord.gg/bQCRJgtC74';
// Apps that need Premium to open.
var PREMIUM_APPS = {youtube: 'YouTube', ai: 'Nebula AI'};
// How many wallpapers in the Wallpapers app are free, and how long free song previews are.
var FREE_WALLPAPERS = 6;
var FREE_SONG_SECONDS = 30;

var NebulaPremium = (function() {
    var KEY = 'nebula_premium_v1';

    function isPremium() {
        try {
            var v = JSON.parse(localStorage.getItem(KEY) || 'null');
            return !!(v && PREMIUM_CODE_HASHES.indexOf(v.h) !== -1);
        } catch(e) { return false; }
    }

    function sha256(text) {
        if(!window.crypto || !crypto.subtle) return Promise.reject(new Error('no crypto'));
        return crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)).then(function(buf) {
            return Array.from(new Uint8Array(buf)).map(function(b) { return b.toString(16).padStart(2, '0'); }).join('');
        });
    }

    function redeem(code) {
        code = String(code || '').trim().toUpperCase();
        if(!code) return Promise.resolve(false);
        return sha256(code).then(function(h) {
            if(PREMIUM_CODE_HASHES.indexOf(h) === -1) return false;
            localStorage.setItem(KEY, JSON.stringify({h: h, t: Date.now()}));
            document.dispatchEvent(new CustomEvent('nebula-premium'));
            return true;
        });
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
                        '<li>Send your payment screenshot on <a href="' + PREMIUM_DISCORD + '" target="_blank" rel="noopener">Discord</a> to get your unlock code.</li>' +
                        '<li>Type the code below.</li>' +
                    '</ol>' +
                '</div>' +
                '<form class="pw-form"><input id="pw-code" type="text" placeholder="NEBULA-XXXX-XXXX" autocomplete="off" spellcheck="false" aria-label="Unlock code"><button type="submit">Unlock</button></form>' +
                '<div class="pw-msg" id="pw-msg" aria-live="polite"></div>' +
            '</div>';
        document.body.appendChild(box);
        box.addEventListener('click', function(e) { if(e.target === box) hide(); });
        box.querySelector('.pw-x').addEventListener('click', hide);
        box.querySelector('.pw-form').addEventListener('submit', function(e) {
            e.preventDefault();
            var msg = document.getElementById('pw-msg');
            msg.className = 'pw-msg';
            msg.textContent = 'Checking...';
            redeem(document.getElementById('pw-code').value).then(function(ok) {
                if(ok) {
                    msg.classList.add('ok');
                    msg.textContent = 'Premium unlocked. Enjoy!';
                    var then = box._then;
                    box._then = null;
                    setTimeout(function() { hide(); if(then) then(); }, 900);
                } else {
                    msg.classList.add('bad');
                    msg.textContent = 'That code is not valid.';
                }
            }).catch(function() {
                msg.classList.add('bad');
                msg.textContent = 'Could not check the code in this browser.';
            });
        });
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
