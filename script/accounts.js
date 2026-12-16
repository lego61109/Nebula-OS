// Nebula accounts: free sign-in on the lock screen. Signing in (or up) is required to use the desktop.
// Accounts live in this browser only. Each account keeps its own desktop, apps, settings,
// chat identity and app data: the signed-in account's data sits in the normal storage keys,
// everyone else's is packed into one storage entry per account and swapped in at sign-in.
// Premium and Nitro are bought for the device, so they stay shared by every account.
(function () {
    var REG = 'nebula_accounts';            // {list: [{id, name, color, salt, hash, made}], active: id|null}
    var BOX = 'nebula_acct_data_';          // + account id (or 'guest'): that account's packed data
    var SHARED = ['nebula_premium_v1', 'cord_nitro'];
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
    function avatar(a, cls) {
        return a ? '<div class="acc-av ' + (cls || '') + '" style="background:' + a.color + '">' + initial(a.name) + '</div>'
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

    // ---------- recovery email ----------
    // Nebula has no mail server, so emails go through FormSubmit (formsubmit.co), a free service
    // that needs no sign-up. The first email to an address asks its owner to click "Activate Form";
    // after that, Nebula can email them. Only a one-time reset code is emailed (it expires in 30
    // minutes); the real recovery code is never stored as text, so it can't be sent.
    var MAIL_URL = 'https://formsubmit.co/ajax/';
    var RESET_MIN = 30;
    function okEmail(e) { return /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(e); }
    function maskEmail(e) {
        var p = String(e || '').split('@'); if (p.length !== 2) return '';
        return p[0].charAt(0) + (p[0].length > 2 ? '•••' : '•') + p[0].slice(-1) + '@' + p[1];
    }
    // Resolves to {ok: true} or {ok: false, activate: bool, message}.
    function sendMail(to, subject, text) {
        return fetch(MAIL_URL + encodeURIComponent(to), {
            method: 'POST', referrerPolicy: 'origin',
            headers: {'Content-Type': 'application/json', 'Accept': 'application/json'},
            body: JSON.stringify({_subject: subject, _template: 'box', _captcha: 'false', message: text})
        }).then(function (r) { return r.json().catch(function () { return {success: r.ok ? 'true' : 'false'}; }); })
          .then(function (j) {
              var ok = j && (j.success === true || j.success === 'true');
              var m = (j && j.message) || '';
              return ok ? {ok: true} : {ok: false, activate: /activat/i.test(m), message: m || 'The email service said no.'};
          }, function () { return {ok: false, message: 'Could not reach the email service. Check the internet connection.'}; });
    }
    function newResetCode() {
        var a = new Uint8Array(8); crypto.getRandomValues(a);
        var c = ''; for (var i = 0; i < 8; i++) c += REC_ABC[a[i] % 32];
        return c.slice(0, 4) + '-' + c.slice(4);
    }
    // Recovery code, or an emailed reset code that hasn't expired.
    function checkReset(a, code) {
        var n = normRec(code);
        if (n.length === 8) {
            if (!a.esalt || !a.ehash || Date.now() > (a.euntil || 0)) return Promise.resolve(false);
            return hashPw(n, a.esalt).then(function (h) { return h === a.ehash; });
        }
        return checkRec(a, code);
    }
    var lastMail = 0, lastReset = 0;   // one email a minute (test emails and reset emails separately)
    function emailResetCode(id) {
        var r = reg(), a = byId(r, id);
        if (!a || !a.email) return Promise.resolve({ok: false, message: 'This account has no recovery email.'});
        if (Date.now() - lastReset < 60000) return Promise.resolve({ok: false, message: 'Wait a minute before sending another email.'});
        lastReset = Date.now();
        var code = newResetCode(), salt = newSalt();
        return hashPw(normRec(code), salt).then(function (h) {
            var r2 = reg(), me = byId(r2, id);
            me.esalt = salt; me.ehash = h; me.euntil = Date.now() + RESET_MIN * 60000; saveReg(r2);
            return sendMail(a.email, 'Your Nebula-OS reset code',
                'Someone (hopefully you) asked to reset the password of the Nebula-OS account "' + a.name + '".\n\n' +
                'Your reset code: ' + code + '\n\nType it on the Nebula-OS sign-in screen under "Forgot password?". ' +
                'It works once and expires in ' + RESET_MIN + ' minutes.\n\nIf this wasn\'t you, ignore this email.');
        });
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

    function showPanel(id) {
        if (!panel) build();
        var r = reg();
        chosen = id !== undefined ? id : r.active;
        if (chosen && !byId(r, chosen)) chosen = null;
        if (!chosen && r.list.length) chosen = r.list[0].id;   // signing in is required: no Guest
        if (!r.list.length) drawCreate(); else drawSignIn();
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
        var box = panel.querySelector('.acc-others');
        box.innerHTML = h;
        box.querySelectorAll('.acc-pick').forEach(function (b) {
            b.onclick = function () { if (b.classList.contains('acc-add')) drawCreate(); else { chosen = b.dataset.id || null; drawSignIn(); } };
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
        if (!a.rhash && !a.email) {
            main.innerHTML = avatar(a, 'lg') + '<div class="acc-name">' + esc(a.name) + '</div>' +
                '<div class="acc-codehelp">This account has no recovery code and no recovery email, so its password cannot be reset. ' +
                'If you remember it later, sign in and set them up in the Account app.</div>' +
                '<button class="acc-btn ghost" id="acc-back">Back</button>';
            main.querySelector('#acc-back').onclick = drawSignIn;
            return;
        }
        main.innerHTML = avatar(a, 'lg') + '<div class="acc-name">Reset password</div>' +
            (a.email ? '<button type="button" class="acc-btn ghost acc-mailbtn" id="acc-mail"><i class="fas fa-envelope"></i> Email a reset code to ' + esc(maskEmail(a.email)) + '</button>' : '') +
            '<form class="acc-form">' +
            '<input class="acc-in" id="acc-rc" placeholder="' + (a.email ? (a.rhash ? 'Emailed code or recovery code' : 'Code from the email') : 'Recovery code (NREC-XXXX-XXXX-XXXX-XXXX)') + '" maxlength="40" autocomplete="off" spellcheck="false">' +
            '<input class="acc-in" id="acc-np" type="password" placeholder="New password" maxlength="64" autocomplete="new-password">' +
            '<input class="acc-in" id="acc-np2" type="password" placeholder="Type the new password again" maxlength="64" autocomplete="new-password">' +
            '<div class="acc-row2"><button type="button" class="acc-btn ghost" id="acc-back">Back</button><button class="acc-btn">Reset password</button></div>' +
            '</form><div class="acc-msg">' + (a.rhash ? 'Type the recovery code you got when you made this account' + (a.email ? ', or get a code by email.' : '.') : 'Get a code by email, then type it here.') + '</div>';
        main.querySelector('#acc-back').onclick = drawSignIn;
        var mb = main.querySelector('#acc-mail');
        if (mb) mb.onclick = function () {
            mb.disabled = true; msg('Sending…');
            emailResetCode(a.id).then(function (res) {
                mb.disabled = false;
                if (res.ok) msg('Sent! Check your inbox (and spam) for a code like ABCD-EFGH. It expires in ' + RESET_MIN + ' minutes.');
                else if (res.activate) msg('This email address was never activated, so the email could not be sent. Look for an "Activate Form" email from FormSubmit, click it, then try again.', true);
                else msg(res.message, true);
                main.querySelector('#acc-rc').focus();
            });
        };
        main.querySelector('form').onsubmit = function (e) {
            e.preventDefault();
            var c = main.querySelector('#acc-rc').value, p = main.querySelector('#acc-np').value, p2 = main.querySelector('#acc-np2').value;
            var len = normRec(c).length;
            if (len !== 16 && len !== 8) return msg('Type the 8-character code from the email, or your 16-character recovery code.', true);
            if (p.length < 4) return msg('Use at least 4 characters for the new password.', true);
            if (p !== p2) return msg('The two passwords are different.', true);
            if (busy) return;
            if (Date.now() < waitUntil) return msg('Too many tries. Wait ' + Math.ceil((waitUntil - Date.now()) / 1000) + ' seconds.', true);
            busy = true; msg('Checking…');
            checkReset(byId(reg(), a.id), c).then(function (ok) {
                if (!ok) {
                    busy = false; fails++;
                    if (fails >= 5) { fails = 0; waitUntil = Date.now() + 30000; return msg('Wrong code. Try again in 30 seconds.', true); }
                    return msg(len === 8 ? 'That code is wrong or has expired.' : 'That recovery code is wrong.', true);
                }
                fails = 0;
                var r = reg(), me = byId(r, a.id), salt = newSalt();
                return hashPw(p, salt).then(function (h) {
                    me.salt = salt; me.hash = h;
                    me.esalt = me.ehash = null; me.euntil = 0;   // any emailed code is used up
                    return makeRec(me);                          // and so is the recovery code: make a new one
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
        if (a && a.hash && !a.rhash && !a.email && window.showNotification) setTimeout(function () { showNotification('Set up account recovery', 'Make a recovery code or add a recovery email in the Account app, so you can reset a forgotten password.', {app: 'Accounts', icon: 'fa-key', time: 12000}); }, 2500);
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
            '<div class="acc-row2">' + (hasAny ? '<button type="button" class="acc-btn ghost" id="acc-cancel">I have an account</button>' : '') + '<button class="acc-btn">Sign up</button></div>' +
            '</form><div class="acc-msg">' + (hasAny ? 'Accounts are free and saved in this browser only.' : 'Make a free account to use Nebula. It is saved in this browser only.') + '</div>';
        if (hasAny) main.querySelector('#acc-cancel').onclick = function () { if (!chosen) chosen = reg().list[0].id; drawSignIn(); };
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
                     color: COLORS[reg().list.length % COLORS.length], salt: h ? salt : null, hash: h, made: Date.now()};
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
        var b = document.getElementById('acc-lockbtn');
        if (!b) {
            b = document.createElement('button');
            b.id = 'acc-lockbtn';
            b.onclick = function (e) { e.stopPropagation(); showPanel(); };
            document.getElementById('lock-screen').appendChild(b);
        }
        b.innerHTML = reg().list.length ? '<i class="fas fa-right-to-bracket"></i> Sign in' : '<i class="fas fa-user-plus"></i> Sign up (free)';
    }

    // ---------- start menu: who is signed in, and the power menu ----------
    function drawStartUser() {
        var a = current();
        var av = document.querySelector('#start-menu .user-avatar');
        var nm = document.querySelector('#start-menu .user-role');
        if (av) { av.innerHTML = a ? initial(a.name) : '<i class="fas fa-user"></i>'; av.style.background = a ? a.color : ''; av.classList.add('acc-sm-av'); }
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
    var API = {
        info: function () {
            var a = me().a; if (!a) return null;
            return {name: a.name, color: a.color, made: a.made, hasPassword: !!a.hash, hasCode: !!a.rhash,
                    email: a.email || '', emailReady: !!a.emailOk, count: reg().list.length};
        },
        rename: function (arg) {
            var n = String(arg && arg.name || '').trim().replace(/\s+/g, ' ').slice(0, 20);
            var x = me(); if (!x.a) return fail('Not signed in.');
            if (!n) return fail('Type a name.');
            if (/^guest$/i.test(n) || x.r.list.some(function (y) { return y.id !== x.a.id && y.name.toLowerCase() === n.toLowerCase(); })) return fail('That name is taken.');
            x.a.name = n; saveReg(x.r); drawStartUser();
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
        // {old, email}: save it and send a welcome email (which also asks FormSubmit to activate it).
        setEmail: function (arg) {
            var e = String(arg && arg.email || '').trim();
            if (!okEmail(e)) return Promise.resolve(fail('That doesn\'t look like an email address.'));
            return withPw(arg.old, function (r, a) {
                a.email = e; a.emailOk = false; saveReg(r);
                return sendMail(e, 'Nebula-OS recovery email',
                    'This email address is now the recovery email for the Nebula-OS account "' + a.name + '".\n\n' +
                    'If you forget your password, press "Forgot password?" on the sign-in screen and Nebula will email you a reset code here.')
                    .then(function (res) {
                        if (res.ok) { var r2 = reg(), b = byId(r2, a.id); b.emailOk = true; saveReg(r2); }
                        return {ok: true, sent: res.ok, activate: !!res.activate, message: res.message || ''};
                    });
            });
        },
        removeEmail: function (arg) {
            return withPw(arg && arg.old, function (r, a) { a.email = ''; a.emailOk = false; a.esalt = a.ehash = null; saveReg(r); return {ok: true}; });
        },
        testEmail: function () {
            var x = me(); if (!x.a || !x.a.email) return Promise.resolve(fail('Add a recovery email first.'));
            if (Date.now() - lastMail < 60000) return Promise.resolve(fail('Wait a minute before sending another email.'));
            lastMail = Date.now();
            return sendMail(x.a.email, 'Nebula-OS test email', 'It works! Nebula-OS can email you a reset code if you forget the password of "' + x.a.name + '".')
                .then(function (res) {
                    if (res.ok) { var r2 = reg(), b = byId(r2, x.a.id); if (b) { b.emailOk = true; saveReg(r2); } }
                    return {ok: res.ok, activate: !!res.activate, message: res.message || ''};
                });
        },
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
    if (window.APP_BRIDGE) window.APP_BRIDGE.account = API;
    window.NebulaAccounts = API;

    // ---------- start-up ----------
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
