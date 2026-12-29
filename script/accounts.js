// Nebula accounts: free sign-in on the lock screen. Signing in (or up) is required to use the desktop.
// Accounts live in this browser only. Each account keeps its own desktop, apps, settings,
// chat identity and app data: the signed-in account's data sits in the normal storage keys,
// everyone else's is packed into one storage entry per account and swapped in at sign-in.
// Premium and Nitro are bought for the device, so they stay shared by every account.
(function () {
    var REG = 'nebula_accounts';            // {list: [{id, name, color, salt, hash, made}], active: id|null}
    var BOX = 'nebula_acct_data_';          // + account id (or 'guest'): that account's packed data
    var SHARED = ['nebula_premium_v1', 'cord_nitro', 'nebula_stats_total'];
    var COLORS = ['#7c5cff', '#e74c3c', '#2ecc71', '#f39c12', '#1abc9c', '#e84393', '#3498db', '#d35400'];
    var MAX = 10;

    function reg() {
        try { var r = JSON.parse(localStorage.getItem(REG)); if (r && Array.isArray(r.list)) return r; } catch (e) {}
        return {list: [], active: null};
    }
    function saveReg(r) { localStorage.setItem(REG, JSON.stringify(r)); }
    function byId(r, id) { for (var i = 0; i < r.list.length; i++) if (r.list[i].id === id) return r.list[i]; return null; }
    function current() { var r = reg(); return r.active ? byId(r, r.active) : null; }
    function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
    function initial(n) { return esc((n || '?').trim().charAt(0).toUpperCase() || '?'); }
    // A profile picture is a small JPEG/PNG/WebP data URL; anything else is ignored.
    var PIC_MAX = 60000;
    function okPic(p) { return typeof p === 'string' && p.length <= PIC_MAX && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+$/.test(p) ? p : null; }
    function picBg(a) { var p = a && okPic(a.pic); return p ? 'url("' + p + '") center / cover no-repeat, ' + a.color : (a ? a.color : ''); }
    function avatar(a, cls) {
        return a ? '<div class="acc-av ' + (cls || '') + '" style=\'background:' + picBg(a) + '\'>' + (okPic(a.pic) ? '' : initial(a.name)) + '</div>'
                 : '<div class="acc-av ' + (cls || '') + ' guest"><i class="fas fa-user"></i></div>';
    }

    // ---------- passwords (PBKDF2, salted; never stored as text) ----------
    function b64(buf) { return btoa(String.fromCharCode.apply(null, new Uint8Array(buf))); }
    function hashPw(pw, salt) {
        var enc = new TextEncoder();
        return crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']).then(function (k) {
            return crypto.subtle.deriveBits({name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: 150000}, k, 256);
        }).then(b64);
    }
    function newSalt() { var a = new Uint8Array(16); crypto.getRandomValues(a); return b64(a); }
    function checkPw(a, pw) {
        if (!a || !a.hash) return Promise.resolve(true);
        return hashPw(pw, a.salt).then(function (h) { return h === a.hash; });
    }

    // ---------- recovery codes: the way back in if a password is forgotten ----------
    // There is no server, so no reset email can be sent. Instead each account with a password gets a
    // one-time recovery code (stored only as a salted hash, like the password). Using it sets a new
    // password and makes a new code.
    var REC_ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    function newRecCode() {
        var a = new Uint8Array(16); crypto.getRandomValues(a);
        var c = ''; for (var i = 0; i < 16; i++) c += REC_ABC[a[i] % 32];
        return 'NREC-' + c.match(/.{4}/g).join('-');
    }
    function normRec(c) { return String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^NREC/, ''); }
    // Give account object `a` a new code; resolves to the code to show the user (once).
    function makeRec(a) {
        var code = newRecCode(), salt = newSalt();
        return hashPw(normRec(code), salt).then(function (h) { a.rsalt = salt; a.rhash = h; return code; });
    }
    function checkRec(a, code) {
        if (!a || !a.rhash) return Promise.resolve(false);
        return hashPw(normRec(code), a.rsalt).then(function (h) { return h === a.rhash; });
    }
    function codeBox(code) {
        return '<div class="acc-code"><code>' + code + '</code><button type="button" class="acc-btn ghost acc-copy">Copy</button></div>' +
            '<div class="acc-codehelp">If you forget your password, this code is the only way back in. Write it down or take a picture of it and keep it somewhere safe. It works once; using it gives you a new code.</div>';
    }
    function wireCopy(root, code) {
        var b = root.querySelector('.acc-copy');
        if (b) b.onclick = function () {
            (navigator.clipboard ? navigator.clipboard.writeText(code) : Promise.reject()).then(function () { b.textContent = 'Copied!'; }, function () {
                var r = document.createRange(); r.selectNodeContents(root.querySelector('.acc-code code'));
                var sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); b.textContent = 'Press Ctrl+C';
            });
        };
    }

    // ---------- swapping one account's data for another's ----------
    function isShared(k) { return k === REG || k.indexOf(BOX) === 0 || SHARED.indexOf(k) !== -1; }
    function liveKeys() { var out = []; for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k && !isShared(k)) out.push(k); } return out; }
    function pack() { var o = {}; liveKeys().forEach(function (k) { o[k] = localStorage.getItem(k); }); return o; }
    function unpack(o) { Object.keys(o || {}).forEach(function (k) { localStorage.setItem(k, o[k]); }); }
    function clearLive() { liveKeys().forEach(function (k) { localStorage.removeItem(k); }); }

    // Make `to` (an account id, or null for Guest) the signed-in account. `fresh`: start it empty.
    // Throws if storage is full; nothing is lost then.
    function swapTo(to, fresh) {
        var r = reg();
        var from = r.active || 'guest', target = to || 'guest';
        if (from !== target) {
            var mine = pack();
            localStorage.setItem(BOX + from, JSON.stringify(mine));   // may throw: storage full
            clearLive();
            var theirs = null;
            if (!fresh) { try { theirs = JSON.parse(localStorage.getItem(BOX + target)); } catch (e) {} }
            try { unpack(theirs); }
            catch (e) { clearLive(); unpack(mine); localStorage.removeItem(BOX + from); throw e; }
            localStorage.removeItem(BOX + target);
        }
        r.active = to || null;
        saveReg(r);
    }

    // ---------- transfer codes: move an account to another browser ----------
    // Accounts live in one browser only. A transfer code carries the account (its password and
    // recovery code stay hashed) plus its desktop, apps and settings, so it can be added to another
    // browser. With a password, the data is encrypted with it, so the code alone is useless.
    var XFER = 'NXFER1-', XFER_SKIP = 400000;   // app data bigger than this (per item) stays behind
    function u8ToB64(u8) { var s = ''; for (var i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); }
    function b64ToU8(b) { var s = atob(b), u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }
    function zip(u8, unzip) {
        if (!window.CompressionStream) return Promise.resolve(u8);
        var st = unzip ? new DecompressionStream('gzip') : new CompressionStream('gzip');
        return new Response(new Blob([u8]).stream().pipeThrough(st)).arrayBuffer().then(function (b) { return new Uint8Array(b); });
    }
    function dataKey(pw, salt) {
        var enc = new TextEncoder();
        return crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveKey']).then(function (k) {
            return crypto.subtle.deriveKey({name: 'PBKDF2', hash: 'SHA-256', salt: b64ToU8(salt), iterations: 150000}, k, {name: 'AES-GCM', length: 256}, false, ['encrypt', 'decrypt']);
        });
    }
    // The signed-in account `a`, whose password `pw` was already checked.
    function makeTransfer(a, pw) {
        var data = pack(), skipped = [];
        Object.keys(data).forEach(function (k) { if (String(data[k] || '').length > XFER_SKIP) { skipped.push(k); delete data[k]; } });
        var acct = {id: a.id, name: a.name, color: a.color, pic: okPic(a.pic), salt: a.salt, hash: a.hash, rsalt: a.rsalt || null, rhash: a.rhash || null, made: a.made};
        var head = {v: 1, a: acct, z: window.CompressionStream ? 1 : 0};
        return zip(new TextEncoder().encode(JSON.stringify(data))).then(function (body) {
            if (!a.hash) return body;
            head.xs = newSalt();
            var iv = new Uint8Array(12); crypto.getRandomValues(iv); head.iv = u8ToB64(iv);
            return dataKey(pw, head.xs).then(function (k) { return crypto.subtle.encrypt({name: 'AES-GCM', iv: iv}, k, body); }).then(function (b) { return new Uint8Array(b); });
        }).then(function (body) {
            head.d = u8ToB64(body);
            return {code: XFER + u8ToB64(new TextEncoder().encode(JSON.stringify(head))), skipped: skipped.length};
        });
    }
    function readTransfer(code) {
        code = String(code || '').replace(/\s+/g, '');
        var i = code.indexOf(XFER);
        if (i < 0) return null;
        try {
            var h = JSON.parse(new TextDecoder().decode(b64ToU8(code.slice(i + XFER.length))));
            if (h.v !== 1 || !h.a || typeof h.a.name !== 'string' || typeof h.a.id !== 'string' || typeof h.d !== 'string') return null;
            return h;
        } catch (e) { return null; }
    }
    // Resolves to the account's data, or null if the password is wrong.
    function openTransfer(h, pw) {
        return checkPw(h.a, pw).then(function (ok) {
            if (!ok) return null;
            var body = b64ToU8(h.d);
            var p = h.a.hash ? dataKey(pw, h.xs).then(function (k) { return crypto.subtle.decrypt({name: 'AES-GCM', iv: b64ToU8(h.iv)}, k, body); }).then(function (b) { return new Uint8Array(b); }) : Promise.resolve(body);
            return p.then(function (u8) { return h.z ? zip(u8, true) : u8; }).then(function (u8) { return JSON.parse(new TextDecoder().decode(u8)) || {}; });
        });
    }

    // ---------- the sign-in panel on the lock screen ----------
    var panel = null, chosen = null, busy = false, fails = 0, waitUntil = 0;
    var realUnlock = window.unlockSystem;

    function build() {
        panel = document.createElement('div');
        panel.id = 'acc-login';
        panel.innerHTML = '<div class="acc-main"></div><div class="acc-others"></div>';
        panel.addEventListener('click', function (e) { e.stopPropagation(); });
        panel.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Escape') hidePanel(); });
        document.getElementById('lock-screen').appendChild(panel);
    }

    // mode: 'signin' or 'signup' from the lock screen buttons; otherwise sign in if there is an account.
    function showPanel(id, mode) {
        if (!panel) build();
        var r = reg();
        chosen = id !== undefined && id !== null ? id : r.active;
        if (chosen && !byId(r, chosen)) chosen = null;
        if (!chosen && r.list.length) chosen = r.list[0].id;   // signing in is required: no Guest
        if (mode === 'signup') drawCreate();
        else if (!r.list.length) { if (mode === 'signin') drawTransferIn(); else drawCreate(); }
        else drawSignIn();
        document.getElementById('lock-screen').classList.add('acc-open');
    }
    function hidePanel() { document.getElementById('lock-screen').classList.remove('acc-open'); }

    function drawOthers(onSignUp) {
        var r = reg();
        var h = '';
        r.list.forEach(function (a) {
            if (a.id === chosen) return;
            h += '<button class="acc-pick" data-id="' + a.id + '">' + avatar(a, 'sm') + '<span>' + esc(a.name) + '</span></button>';
        });
        if (!onSignUp && r.list.length < MAX) h += '<button class="acc-pick acc-add"><div class="acc-av sm add"><i class="fas fa-plus"></i></div><span>Sign up</span></button>';
        if (onSignUp !== 'xfer' && r.list.length < MAX) h += '<button class="acc-pick acc-xfer"><div class="acc-av sm add"><i class="fas fa-right-to-bracket"></i></div><span>From another browser</span></button>';
        var box = panel.querySelector('.acc-others');
        box.innerHTML = h;
        box.querySelectorAll('.acc-pick').forEach(function (b) {
            b.onclick = function () { if (b.classList.contains('acc-add')) drawCreate(); else if (b.classList.contains('acc-xfer')) drawTransferIn(); else { chosen = b.dataset.id || null; drawSignIn(); } };
        });
    }

    function drawSignIn() {
        var r = reg(), a = chosen ? byId(r, chosen) : null;
        var main = panel.querySelector('.acc-main');
        var needPw = a && a.hash;
        main.innerHTML = avatar(a, 'lg') + '<div class="acc-name">' + (a ? esc(a.name) : 'Guest') + '</div>' +
            (needPw
                ? '<form class="acc-row"><input type="password" class="acc-in" placeholder="Password" autocomplete="current-password" maxlength="64"><button class="acc-go" title="Sign in"><i class="fas fa-arrow-right"></i></button></form>'
                : '<form class="acc-row"><button class="acc-btn">Sign in</button></form>') +
            '<div class="acc-msg"></div>' +
            (needPw ? '<button type="button" class="acc-link" id="acc-forgot">Forgot password?</button>' : '');
        if (needPw) main.querySelector('#acc-forgot').onclick = function () { drawForgot(a); };
        var f = main.querySelector('form');
        f.onsubmit = function (e) { e.preventDefault(); signIn(a, needPw ? main.querySelector('.acc-in').value : ''); };
        var inp = main.querySelector('.acc-in');
        setTimeout(function () { (inp || main.querySelector('.acc-btn')).focus(); }, 50);
        drawOthers();
    }

    function msg(t, bad) { var m = panel.querySelector('.acc-msg'); if (m) { m.textContent = t; m.classList.toggle('bad', !!bad); } }

    function signIn(a, pw) {
        if (busy) return;
        if (Date.now() < waitUntil) { msg('Too many tries. Wait ' + Math.ceil((waitUntil - Date.now()) / 1000) + ' seconds.', true); return; }
        busy = true; msg('Signing in…');
        checkPw(a, pw).then(function (ok) {
            busy = false;
            if (!ok) {
                fails++;
                if (fails >= 5) { fails = 0; waitUntil = Date.now() + 30000; msg('Wrong password. Try again in 30 seconds.', true); }
                else msg('That password is wrong. Try again.', true);
                var i = panel.querySelector('.acc-in'); if (i) { i.value = ''; i.focus(); }
                return;
            }
            fails = 0;
            goInto(a ? a.id : null, false);
        }).catch(function () { busy = false; msg('Sign-in does not work in this browser.', true); });
    }

    // Enter the desktop as `id`. Another account's data needs a reload to load cleanly.
    function goInto(id, fresh) {
        var r = reg();
        if ((r.active || null) === (id || null) && !fresh) { hidePanel(); realUnlock.apply(window); afterIn(); return; }
        try { swapTo(id, fresh); }
        catch (e) { msg('Storage is full, so the switch was cancelled. Delete some app data and try again.', true); return; }
        sessionStorage.setItem('nebula_signed_in', id || 'guest');
        msg('Loading your desktop…');
        setTimeout(function () { location.reload(); }, 150);
    }

    // Show a new recovery code on the lock screen panel, then carry on.
    function drawCode(code, title, then) {
        var main = panel.querySelector('.acc-main');
        main.innerHTML = '<div class="acc-av lg add"><i class="fas fa-key"></i></div><div class="acc-name">' + title + '</div>' + codeBox(code) +
            '<label class="acc-chk"><input type="checkbox" id="acc-saved"> I saved my recovery code</label>' +
            '<button class="acc-btn" id="acc-cont" disabled>Continue</button><div class="acc-msg"></div>';
        wireCopy(main, code);
        var cb = main.querySelector('#acc-saved'), go = main.querySelector('#acc-cont');
        cb.onchange = function () { go.disabled = !cb.checked; };
        go.onclick = function () { go.disabled = true; then(); };
        panel.querySelector('.acc-others').innerHTML = '';
    }

    function drawForgot(a) {
        var main = panel.querySelector('.acc-main');
        if (!a.rhash) {
            main.innerHTML = avatar(a, 'lg') + '<div class="acc-name">' + esc(a.name) + '</div>' +
                '<div class="acc-codehelp">This account has no recovery code, so its password cannot be reset. ' +
                'If you remember it later, sign in and make a recovery code in the Account app.</div>' +
                '<button class="acc-btn ghost" id="acc-back">Back</button>';
            main.querySelector('#acc-back').onclick = drawSignIn;
            return;
        }
        main.innerHTML = avatar(a, 'lg') + '<div class="acc-name">Reset password</div>' +
            '<form class="acc-form">' +
            '<input class="acc-in" id="acc-rc" placeholder="Recovery code (NREC-XXXX-XXXX-XXXX-XXXX)" maxlength="40" autocomplete="off" spellcheck="false">' +
            '<input class="acc-in" id="acc-np" type="password" placeholder="New password" maxlength="64" autocomplete="new-password">' +
            '<input class="acc-in" id="acc-np2" type="password" placeholder="Type the new password again" maxlength="64" autocomplete="new-password">' +
            '<div class="acc-row2"><button type="button" class="acc-btn ghost" id="acc-back">Back</button><button class="acc-btn">Reset password</button></div>' +
            '</form><div class="acc-msg">Type the recovery code you got when you made this account.</div>';
        main.querySelector('#acc-back').onclick = drawSignIn;
        main.querySelector('form').onsubmit = function (e) {
            e.preventDefault();
            var c = main.querySelector('#acc-rc').value, p = main.querySelector('#acc-np').value, p2 = main.querySelector('#acc-np2').value;
            if (normRec(c).length !== 16) return msg('A recovery code has 16 letters and numbers after NREC.', true);
            if (p.length < 4) return msg('Use at least 4 characters for the new password.', true);
            if (p !== p2) return msg('The two passwords are different.', true);
            if (busy) return;
            if (Date.now() < waitUntil) return msg('Too many tries. Wait ' + Math.ceil((waitUntil - Date.now()) / 1000) + ' seconds.', true);
            busy = true; msg('Checking…');
            checkRec(byId(reg(), a.id), c).then(function (ok) {
                if (!ok) {
                    busy = false; fails++;
                    if (fails >= 5) { fails = 0; waitUntil = Date.now() + 30000; return msg('Wrong code. Try again in 30 seconds.', true); }
                    return msg('That recovery code is wrong.', true);
                }
                fails = 0;
                var r = reg(), me = byId(r, a.id), salt = newSalt();
                return hashPw(p, salt).then(function (h) {
                    me.salt = salt; me.hash = h;
                    return makeRec(me);                       // the old code is used up
                }).then(function (code) {
                    busy = false; saveReg(r);
                    drawCode(code, 'Password changed! Here is your new recovery code', function () { goInto(me.id, false); });
                });
            }).catch(function () { busy = false; msg('Could not reset the password in this browser.', true); });
        };
        setTimeout(function () { main.querySelector('#acc-rc').focus(); }, 50);
        drawOthers();
    }

    function afterIn() {
        drawStartUser();
        var a = current();
        if (a && window.showNotification) setTimeout(function () { showNotification('Welcome back, ' + esc(a.name) + '!', 'You are signed in.', {app: 'Accounts', icon: 'fa-user'}); }, 700);
        if (a && a.hash && !a.rhash && window.showNotification) setTimeout(function () { showNotification('Make a recovery code', 'Make one in the Account app, so you can reset a forgotten password.', {app: 'Accounts', icon: 'fa-key', time: 12000}); }, 2500);
    }

    // Sign in with a transfer code from another browser.
    function drawTransferIn() {
        var r = reg();
        var main = panel.querySelector('.acc-main');
        main.innerHTML = '<div class="acc-av lg add"><i class="fas fa-right-to-bracket"></i></div><div class="acc-name">Sign in</div>' +
            '<div class="acc-codehelp">' + (r.list.length ? '' : 'There are no accounts in this browser yet. ') +
            'Accounts are saved in the browser where they were made. To use yours here, open the <b>Account</b> app there, make a <b>transfer code</b>, and paste it below (or open the file).</div>' +
            '<form class="acc-form">' +
            '<textarea class="acc-in acc-xcode" id="acc-xc" placeholder="Paste your transfer code (NXFER1-...)" spellcheck="false" autocomplete="off"></textarea>' +
            '<div class="acc-row2"><label class="acc-btn ghost acc-file"><input type="file" id="acc-xf" accept=".txt,text/plain" hidden>Open file</label><button class="acc-btn">Next</button></div>' +
            '</form><div class="acc-msg"></div>' +
            '<button type="button" class="acc-link" id="acc-toup">No account? Sign up (free)</button>';
        main.querySelector('#acc-toup').onclick = drawCreate;
        main.querySelector('#acc-xf').onchange = function () {
            var f = this.files && this.files[0]; if (!f) return;
            f.text().then(function (t) { main.querySelector('#acc-xc').value = t.trim(); next(); });
        };
        function next() {
            var h = readTransfer(main.querySelector('#acc-xc').value);
            if (!h) return msg('That is not a transfer code. It starts with NXFER1-.', true);
            drawTransferPw(h);
        }
        main.querySelector('form').onsubmit = function (e) { e.preventDefault(); next(); };
        setTimeout(function () { main.querySelector('#acc-xc').focus(); }, 50);
        drawOthers('xfer');
    }
    function drawTransferPw(h) {
        var a = h.a, main = panel.querySelector('.acc-main');
        main.innerHTML = avatar(a, 'lg') + '<div class="acc-name">' + esc(a.name) + '</div>' +
            (a.hash ? '<form class="acc-row"><input type="password" class="acc-in" placeholder="Password" autocomplete="current-password" maxlength="64"><button class="acc-go" title="Sign in"><i class="fas fa-arrow-right"></i></button></form>'
                    : '<form class="acc-row"><button class="acc-btn">Add to this browser</button></form>') +
            '<div class="acc-msg">' + (a.hash ? 'Type this account\'s password to add it to this browser.' : '') + '</div>' +
            '<button type="button" class="acc-link" id="acc-xback">Back</button>';
        main.querySelector('#acc-xback').onclick = drawTransferIn;
        var inp = main.querySelector('.acc-in');
        main.querySelector('form').onsubmit = function (e) {
            e.preventDefault();
            if (busy) return;
            if (Date.now() < waitUntil) return msg('Too many tries. Wait ' + Math.ceil((waitUntil - Date.now()) / 1000) + ' seconds.', true);
            busy = true; msg('Checking…');
            openTransfer(h, inp ? inp.value : '').then(function (data) {
                busy = false;
                if (!data) {
                    fails++;
                    if (fails >= 5) { fails = 0; waitUntil = Date.now() + 30000; msg('Wrong password. Try again in 30 seconds.', true); }
                    else msg('That password is wrong. Try again.', true);
                    if (inp) { inp.value = ''; inp.focus(); }
                    return;
                }
                fails = 0;
                addTransferred(h.a, data);
            }).catch(function () { busy = false; msg('This transfer code is damaged. Make a new one and try again.', true); });
        };
        setTimeout(function () { (inp || main.querySelector('.acc-btn')).focus(); }, 50);
    }
    function addTransferred(a, data) {
        var r = reg();
        if (byId(r, a.id)) { msg('This account is already in this browser. Signing in…'); chosen = a.id; setTimeout(drawSignIn, 900); return; }
        if (r.list.length >= MAX) return msg('This browser already has ' + MAX + ' accounts.', true);
        var name = a.name, n = 2;
        while (/^guest$/i.test(name) || r.list.some(function (x) { return x.name.toLowerCase() === name.toLowerCase(); })) name = a.name.slice(0, 17) + ' ' + (n++);
        var acct = {id: a.id, name: name, color: a.color || COLORS[0], pic: okPic(a.pic), salt: a.salt || null, hash: a.hash || null, rsalt: a.rsalt || null, rhash: a.rhash || null, made: a.made || Date.now(), counted: true};
        try { localStorage.setItem(BOX + a.id, JSON.stringify(data)); }
        catch (e) { localStorage.removeItem(BOX + a.id); return msg('This browser\'s storage is full, so the account could not be added.', true); }
        r.list.push(acct); saveReg(r);
        chosen = a.id;
        goInto(a.id, false);
    }

    function drawCreate() {
        var r = reg();
        var fromGuest = !r.active;
        var main = panel.querySelector('.acc-main');
        var hasAny = r.list.length > 0;
        main.innerHTML = '<div class="acc-av lg add"><i class="fas fa-user-plus"></i></div><div class="acc-name">Sign up</div>' +
            '<form class="acc-form">' +
            '<input class="acc-in" id="acc-n" placeholder="Name" maxlength="20" autocomplete="off">' +
            '<input class="acc-in" id="acc-p" type="password" placeholder="Password (optional)" maxlength="64" autocomplete="new-password">' +
            '<input class="acc-in" id="acc-p2" type="password" placeholder="Type the password again" maxlength="64" autocomplete="new-password">' +
            (fromGuest ? '<label class="acc-chk"><input type="checkbox" id="acc-keep" checked> Keep my current desktop, apps and settings</label>' : '') +
            '<div class="acc-row2"><button type="button" class="acc-btn ghost" id="acc-cancel">I have an account</button><button class="acc-btn">Sign up</button></div>' +
            '</form><div class="acc-msg">' + (hasAny ? 'Accounts are free and saved in this browser only.' : 'Make a free account to use Nebula. It is saved in this browser only.') + '</div>';
        main.querySelector('#acc-cancel').onclick = function () { if (!reg().list.length) return drawTransferIn(); if (!chosen) chosen = reg().list[0].id; drawSignIn(); };
        main.querySelector('form').onsubmit = function (e) {
            e.preventDefault();
            var n = main.querySelector('#acc-n').value.trim().replace(/\s+/g, ' ');
            var p = main.querySelector('#acc-p').value, p2 = main.querySelector('#acc-p2').value;
            var keep = fromGuest && main.querySelector('#acc-keep').checked;
            if (!n) return msg('Type a name.', true);
            if (/^guest$/i.test(n) || reg().list.some(function (x) { return x.name.toLowerCase() === n.toLowerCase(); })) return msg('That name is taken. Pick another.', true);
            if (p && p.length < 4) return msg('Use at least 4 characters, or leave the password empty.', true);
            if (p !== p2) return msg('The two passwords are different.', true);
            if (reg().list.length >= MAX) return msg('This browser already has ' + MAX + ' accounts.', true);
            if (busy) return; busy = true; msg('Creating…');
            var salt = newSalt();
            var a = null;
            (p ? hashPw(p, salt) : Promise.resolve(null)).then(function (h) {
                a = {id: 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: n,
                     color: COLORS[Math.floor(Math.random() * COLORS.length)], salt: h ? salt : null, hash: h, made: Date.now()};
                return h ? makeRec(a) : null;
            }).then(function (code) {
                busy = false;
                var r2 = reg();
                r2.list.push(a); saveReg(r2);
                chosen = a.id;
                function enter() {
                    if (keep) {   // Guest's things become this account's: nothing to swap.
                        var r3 = reg(); r3.active = a.id; saveReg(r3);
                        hidePanel(); realUnlock.apply(window); afterIn();
                    } else goInto(a.id, true);
                }
                if (code) drawCode(code, 'Save your recovery code', enter); else enter();
            }).catch(function () { busy = false; msg('Accounts do not work in this browser.', true); });
        };
        setTimeout(function () { main.querySelector('#acc-n').focus(); }, 50);
        drawOthers(true);
    }

    // ---------- lock screen: click opens the sign-in panel ----------
    window.unlockSystem = function () {
        showPanel();   // always sign in (or sign up) first
    };
    window.nebulaShowSignIn = showPanel;

    // A hint on the lock screen: click to sign in, or to sign up if this browser has no account yet.
    function lockButton() {
        var box = document.getElementById('acc-lockbtns');
        if (!box) {
            box = document.createElement('div');
            box.id = 'acc-lockbtns';
            box.innerHTML = '<button id="acc-lockbtn"><i class="fas fa-right-to-bracket"></i> Sign in</button>' +
                            '<button id="acc-signupbtn"><i class="fas fa-user-plus"></i> Sign up (free)</button>';
            box.querySelector('#acc-lockbtn').onclick = function (e) { e.stopPropagation(); showPanel(null, 'signin'); };
            box.querySelector('#acc-signupbtn').onclick = function (e) { e.stopPropagation(); showPanel(null, 'signup'); };
            document.getElementById('lock-screen').appendChild(box);
        }
    }

    // ---------- start menu: who is signed in, and the power menu ----------
    function drawStartUser() {
        var a = current();
        var av = document.querySelector('#start-menu .user-avatar');
        var nm = document.querySelector('#start-menu .user-role');
        if (av) { av.innerHTML = a ? (okPic(a.pic) ? '' : initial(a.name)) : '<i class="fas fa-user"></i>'; av.style.background = a ? picBg(a) : ''; av.classList.add('acc-sm-av'); }
        if (nm) nm.textContent = a ? a.name : 'Guest';
        var up = document.querySelector('#start-menu .user-profile');
        if (up && !up.__acc) { up.__acc = true; up.style.cursor = 'pointer'; up.title = 'Account'; up.onclick = function (e) { e.stopPropagation(); openPower(true); }; }
        var pb = document.querySelector('#start-menu .power-btn');
        if (pb && !pb.__acc) { pb.__acc = true; pb.removeAttribute('onclick'); pb.onclick = function (e) { e.stopPropagation(); openPower(false); }; }
        lockButton();
    }

    function closeStart() { var sm = document.getElementById('start-menu'); if (sm && sm.classList.contains('open') && window.toggleStartMenu) toggleStartMenu(); }

    window.nebulaLock = function () {
        closePower(); closeStart();
        var scr = document.getElementById('lock-screen');
        scr.classList.remove('slide-up');
        if (window.showLockScreen) showLockScreen(); else scr.classList.add('active');
        window.isDesktopActive = false;
        var bv = document.getElementById('bg-video'); if (bv) bv.pause();
    };

    var pop = null;
    function closePower() { if (pop) { pop.remove(); pop = null; } }
    function openPower(isUser) {
        closePower();
        var a = current(), r = reg();
        pop = document.createElement('div');
        pop.id = 'acc-pop';
        var items = isUser
            ? [['fa-lock', 'Lock', 'lock'], ['fa-right-from-bracket', a ? 'Sign out' : 'Sign in', 'out'], ['fa-user-gear', a ? 'Account' : 'Sign up', 'settings']]
            : [['fa-lock', 'Lock', 'lock'], ['fa-right-from-bracket', a ? 'Sign out' : 'Sign in', 'out'], ['fa-rotate-right', 'Restart', 'restart']];
        pop.innerHTML = (isUser ? '<div class="acc-pop-head">' + avatar(a, 'sm') + '<div><b>' + (a ? esc(a.name) : 'Guest') + '</b><small>' + (a ? (a.hash ? 'Password on' : 'No password') : 'Not signed in') + '</small></div></div>' : '') +
            items.map(function (it) { return '<button data-k="' + it[2] + '"><i class="fas ' + it[0] + ' fa-fw"></i> ' + it[1] + '</button>'; }).join('');
        pop.addEventListener('click', function (e) {
            e.stopPropagation();
            var b = e.target.closest('button'); if (!b) return;
            var k = b.dataset.k;
            if (k === 'lock') nebulaLock();
            else if (k === 'out') { nebulaLock(); setTimeout(function () { showPanel(); }, 50); }
            else if (k === 'restart') location.reload();
            else if (k === 'settings') { closePower(); closeStart(); if (a) openAccountApp(); else { nebulaLock(); setTimeout(function () { showPanel(); drawCreate(); }, 50); } }
        });
        document.getElementById('start-menu').appendChild(pop);
        pop.style.left = isUser ? '20px' : 'auto';
        pop.style.right = isUser ? 'auto' : '20px';
    }
    document.addEventListener('click', closePower);

    // ---------- the Account app (script/Apps/Account) talks to this API ----------
    function openAccountApp() {
        if (window.openWindow && window.APPS && window.APPS.account) openWindow('account');
    }
    window.nebulaOpenAccount = openAccountApp;

    function me() { var r = reg(); return {r: r, a: r.active ? byId(r, r.active) : null}; }
    function fail(t) { return {ok: false, message: t}; }
    // Check the current password (accounts without one pass), then run fn(r, a).
    function withPw(pw, fn) {
        var x = me(); if (!x.a) return Promise.resolve(fail('Not signed in.'));
        return checkPw(x.a, pw || '').then(function (ok) {
            if (!ok) return fail('Your current password is wrong.');
            return fn(x.r, x.a);
        });
    }
    // Tell open apps (Chat) that the name or picture changed.
    function changed() {
        try { document.dispatchEvent(new CustomEvent('nebula-account-changed')); } catch (e) {}
        var f = document.getElementById('frame-chat');
        if (f && f.contentWindow) f.contentWindow.postMessage({nebula: 'account-changed'}, '*');
    }
    var API = {
        info: function () {
            var a = me().a; if (!a) return null;
            return {name: a.name, color: a.color, pic: okPic(a.pic), colors: COLORS, made: a.made, hasPassword: !!a.hash, hasCode: !!a.rhash,
                    count: reg().list.length};
        },
        rename: function (arg) {
            var n = String(arg && arg.name || '').trim().replace(/\s+/g, ' ').slice(0, 20);
            var x = me(); if (!x.a) return fail('Not signed in.');
            if (!n) return fail('Type a name.');
            if (/^guest$/i.test(n) || x.r.list.some(function (y) { return y.id !== x.a.id && y.name.toLowerCase() === n.toLowerCase(); })) return fail('That name is taken.');
            x.a.name = n; saveReg(x.r); drawStartUser(); changed();
            return {ok: true, name: n};
        },
        // {pic: data URL} sets the profile picture, {pic: null} removes it; {color} picks the
        // background color shown behind the first letter when there is no picture.
        picture: function (arg) {
            var x = me(); if (!x.a) return fail('Not signed in.');
            arg = arg || {};
            if ('color' in arg) {
                if (COLORS.indexOf(arg.color) < 0) return fail('Pick one of the colors.');
                x.a.color = arg.color;
            }
            if ('pic' in arg) {
                if (arg.pic && !okPic(arg.pic)) return fail('That picture could not be used. Try a smaller JPG or PNG.');
                if (arg.pic) x.a.pic = arg.pic; else delete x.a.pic;
            }
            try { saveReg(x.r); } catch (e) { return fail('This browser\'s storage is full, so the picture could not be saved.'); }
            drawStartUser();
            changed();
            return {ok: true};
        },
        // {old, password} sets or changes it; {old, remove: true} removes it. A new password without a
        // recovery code gets one, returned as `code`.
        password: function (arg) {
            arg = arg || {};
            if (!arg.remove && String(arg.password || '').length < 4) return Promise.resolve(fail('Use at least 4 characters.'));
            return withPw(arg.old, function (r, a) {
                if (arg.remove) { a.salt = a.hash = a.rsalt = a.rhash = null; saveReg(r); drawStartUser(); return {ok: true}; }
                var salt = newSalt();
                return hashPw(arg.password, salt).then(function (h) {
                    a.salt = salt; a.hash = h;
                    return a.rhash ? null : makeRec(a);
                }).then(function (code) { saveReg(r); drawStartUser(); return {ok: true, code: code}; });
            });
        },
        newCode: function (arg) {
            return withPw(arg && arg.old, function (r, a) {
                if (!a.hash) return fail('Set a password first. Accounts without one don\'t need a recovery code.');
                return makeRec(a).then(function (code) { saveReg(r); return {ok: true, code: code}; });
            });
        },
        // {old}: a code that adds this account (with its desktop, apps and settings) to another browser.
        transfer: function (arg) {
            return withPw(arg && arg.old, function (r, a) {
                return makeTransfer(a, arg && arg.old || '').then(function (x) { return {ok: true, code: x.code, skipped: x.skipped, hasPassword: !!a.hash}; });
            });
        },
        // For the sign-up counter (online.js): the signed-in account's id, its look, and whether it was counted yet.
        who: function () { var a = me().a; return a ? {id: a.id, name: a.name, color: a.color, pic: okPic(a.pic), counted: !!a.counted} : null; },
        markCounted: function () { var x = me(); if (x.a && !x.a.counted) { x.a.counted = true; saveReg(x.r); } return {ok: true}; },
        lock: function () { setTimeout(window.nebulaLock, 50); return {ok: true}; },
        signOut: function () { setTimeout(function () { nebulaLock(); setTimeout(function () { showPanel(); }, 50); }, 50); return {ok: true}; },
        // {old, confirm: name}
        remove: function (arg) {
            var x = me(); if (!x.a) return Promise.resolve(fail('Not signed in.'));
            if (String(arg && arg.confirm || '').trim().toLowerCase() !== x.a.name.toLowerCase()) return Promise.resolve(fail('Type your account name exactly to confirm.'));
            return withPw(arg.old, function (r, a) {
                r.list = r.list.filter(function (y) { return y.id !== a.id; });
                r.active = null; saveReg(r);
                clearLive();                                    // this account's data is gone
                var g = null; try { g = JSON.parse(localStorage.getItem(BOX + 'guest')); } catch (e) {}
                unpack(g); localStorage.removeItem(BOX + 'guest');
                sessionStorage.removeItem('nebula_signed_in');
                setTimeout(function () { location.reload(); }, 300);
                return {ok: true};
            });
        }
    };
    if (window.APP_BRIDGE) {
        window.APP_BRIDGE.account = API;
        // Chat only gets the name, color and picture, can rename, and can open the Account app.
        window.APP_BRIDGE.chat = {
            who: function () { var a = me().a; return a ? {name: a.name, color: a.color, pic: okPic(a.pic)} : null; },
            rename: API.rename,
            openAccount: function () { setTimeout(openAccountApp, 0); return {ok: true}; }
        };
    }
    window.NebulaAccounts = API;

    // ---------- start-up ----------
    // Recovery email was removed: forget any addresses saved while it existed.
    (function () {
        var r = reg(), changed = false;
        r.list.forEach(function (a) {
            ['email', 'emailOk', 'esalt', 'ehash', 'euntil'].forEach(function (k) { if (k in a) { delete a[k]; changed = true; } });
        });
        if (changed) saveReg(r);
    })();
    // After a switch the page reloads: go straight to the desktop of the account just signed into.
    var just = sessionStorage.getItem('nebula_signed_in');
    sessionStorage.removeItem('nebula_signed_in');
    document.addEventListener('DOMContentLoaded', function () {
        drawStartUser();
        var r = reg();
        if (just && just === (r.active || 'guest')) setTimeout(function () { realUnlock.apply(window); afterIn(); }, 400);
    });
    if (document.readyState !== 'loading') drawStartUser();
})();
