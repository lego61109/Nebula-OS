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
            '<div class="acc-msg"></div>';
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

    function afterIn() {
        drawStartUser();
        var a = current();
        if (a && window.showNotification) setTimeout(function () { showNotification('Welcome back, ' + esc(a.name) + '!', 'You are signed in.', {app: 'Accounts', icon: 'fa-user'}); }, 700);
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
            (p ? hashPw(p, salt) : Promise.resolve(null)).then(function (h) {
                busy = false;
                var r2 = reg();
                var a = {id: 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: n,
                         color: COLORS[r2.list.length % COLORS.length], salt: h ? salt : null, hash: h, made: Date.now()};
                r2.list.push(a); saveReg(r2);
                chosen = a.id;
                if (keep) {   // Guest's things become this account's: nothing to swap.
                    r2.active = a.id; saveReg(r2);
                    hidePanel(); realUnlock.apply(window); afterIn();
                } else goInto(a.id, true);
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
            ? [['fa-lock', 'Lock', 'lock'], ['fa-right-from-bracket', a ? 'Sign out' : 'Sign in', 'out'], ['fa-user-gear', a ? 'Account settings' : 'Sign up', 'settings']]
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
            else if (k === 'settings') { closePower(); closeStart(); if (a) openSettings(); else { nebulaLock(); setTimeout(function () { showPanel(); drawCreate(); }, 50); } }
        });
        document.getElementById('start-menu').appendChild(pop);
        pop.style.left = isUser ? '20px' : 'auto';
        pop.style.right = isUser ? 'auto' : '20px';
    }
    document.addEventListener('click', closePower);

    // ---------- account settings: name, password, delete ----------
    function openSettings() {
        var a = current(); if (!a) return;
        var d = document.createElement('div');
        d.id = 'acc-dlg';
        d.innerHTML = '<div class="acc-card">' + avatar(a, 'lg') + '<h3>Account settings</h3>' +
            '<label>Name</label><input class="acc-in" id="as-n" maxlength="20" value="' + esc(a.name) + '">' +
            '<label>' + (a.hash ? 'Current password' : 'Password') + '</label>' +
            (a.hash ? '<input class="acc-in" id="as-old" type="password" placeholder="Needed to save changes" maxlength="64">' : '') +
            '<input class="acc-in" id="as-p" type="password" placeholder="' + (a.hash ? 'New password (empty = keep it)' : 'New password (optional)') + '" maxlength="64">' +
            '<input class="acc-in" id="as-p2" type="password" placeholder="Type the new password again" maxlength="64">' +
            (a.hash ? '<label class="acc-chk"><input type="checkbox" id="as-rm"> Remove my password</label>' : '') +
            '<div class="acc-msg"></div>' +
            '<div class="acc-row2"><button class="acc-btn danger" id="as-del">Delete account</button><span style="flex:1"></span><button class="acc-btn ghost" id="as-x">Close</button><button class="acc-btn" id="as-save">Save</button></div></div>';
        document.body.appendChild(d);
        function m(t, bad) { var e = d.querySelector('.acc-msg'); e.textContent = t; e.classList.toggle('bad', !!bad); }
        function oldOk() { return checkPw(a, a.hash ? d.querySelector('#as-old').value : ''); }
        d.onclick = function (e) { if (e.target === d) d.remove(); };
        d.querySelector('#as-x').onclick = function () { d.remove(); };
        d.querySelector('#as-save').onclick = function () {
            var n = d.querySelector('#as-n').value.trim().replace(/\s+/g, ' ');
            var p = d.querySelector('#as-p').value, p2 = d.querySelector('#as-p2').value;
            var rm = a.hash && d.querySelector('#as-rm').checked;
            if (!n) return m('Type a name.', true);
            if (/^guest$/i.test(n) || reg().list.some(function (x) { return x.id !== a.id && x.name.toLowerCase() === n.toLowerCase(); })) return m('That name is taken.', true);
            if (p && p.length < 4) return m('Use at least 4 characters.', true);
            if (p !== p2) return m('The two new passwords are different.', true);
            m('Saving…');
            oldOk().then(function (ok) {
                if (!ok) return m('Your current password is wrong.', true);
                var salt = newSalt();
                return (p ? hashPw(p, salt) : Promise.resolve(null)).then(function (h) {
                    var r = reg(), me = byId(r, a.id);
                    me.name = n;
                    if (h) { me.salt = salt; me.hash = h; } else if (rm) { me.salt = null; me.hash = null; }
                    saveReg(r); a = me; drawStartUser();
                    m('Saved.');
                    d.querySelectorAll('input[type=password]').forEach(function (i) { i.value = ''; });
                });
            }).catch(function () { m('Could not save.', true); });
        };
        d.querySelector('#as-del').onclick = function () {
            var sure = prompt('This deletes the account "' + a.name + '" and everything saved in it (desktop, apps, chat). Type the account name to confirm:');
            if (sure === null) return;
            if (sure.trim().toLowerCase() !== a.name.toLowerCase()) return m('The name did not match, so nothing was deleted.', true);
            oldOk().then(function (ok) {
                if (!ok) return m('Type your current password above first.', true);
                var r = reg();
                r.list = r.list.filter(function (x) { return x.id !== a.id; });
                r.active = null; saveReg(r);
                clearLive();                                    // this account's data is gone
                var g = null; try { g = JSON.parse(localStorage.getItem(BOX + 'guest')); } catch (e) {}
                unpack(g); localStorage.removeItem(BOX + 'guest');
                sessionStorage.removeItem('nebula_signed_in');
                location.reload();
            });
        };
    }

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
