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


    // ---------- cloud accounts: username + password on any browser (Firebase) ----------
    // A cloud account signs in with Firebase Authentication (the username becomes a hidden email
    // address; no email is ever sent). Its desktop, apps and settings are saved in the Realtime
    // Database at u/<uid>, which only that account can read, and synced while it is signed in.
    // Forgotten passwords: a random key K is kept twice, sealed with the password (u/<uid>/kw) and
    // with the recovery code (rec/<username>, public but useless without the code). K also seals
    // the password itself, so the recovery code can sign in and set a new password.
    var FB = {key: 'AIzaSyA9XVZnAIfsQOOoFlRKy-tj4-9Cj39DEXo', db: 'https://nebula-chat-6ad9d-default-rtdb.firebaseio.com', mail: '@u.nebula-chat-6ad9d.firebaseapp.com'};
    var NET = 'Could not reach the account server. Check your internet and try again.';
    // Not synced: Chat's saved message copies and server records (it downloads them again), and its own sign-in.
    var NO_SYNC = /^(cord3_arc_|cord2_cfg_|cord3_avsent$|cord3_fbauth$)/;
    function normUser(u) { return String(u || '').trim().toLowerCase(); }
    function userErr(u) { return /^[a-z0-9_-]{3,20}$/.test(u) ? '' : 'A username is 3 to 20 letters, numbers, - or _ (no spaces).'; }
    function fbMsg(c) {
        c = String(c || '');
        if (/EMAIL_EXISTS/.test(c)) return 'That username is taken.';
        if (/INVALID_LOGIN|INVALID_PASSWORD|EMAIL_NOT_FOUND|INVALID_EMAIL/.test(c)) return 'Wrong username or password.';
        if (/WEAK_PASSWORD/.test(c)) return 'Use at least 6 characters for the password.';
        if (/TOO_MANY/.test(c)) return 'Too many tries from this network. Wait a few minutes and try again.';
        if (/OPERATION_NOT_ALLOWED|ADMIN_ONLY/.test(c)) return 'Username accounts are not turned on yet (Firebase: enable Email/Password sign-in).';
        if (/USER_DISABLED/.test(c)) return 'This account has been turned off.';
        if (/TOKEN|CREDENTIAL_TOO_OLD|USER_NOT_FOUND/.test(c)) return 'Please sign in again.';
        return 'The account server said: ' + c;
    }
    function idt(method, body) {
        return fetch('https://identitytoolkit.googleapis.com/v1/accounts:' + method + '?key=' + FB.key, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)})
            .catch(function () { throw new Error(NET); })
            .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(fbMsg(j.error && j.error.message)); return j; }); });
    }
    var sess = {};   // uid -> {uid, id (token), rt, until}
    function keepSess(j) { var x = {uid: j.localId, id: j.idToken, rt: j.refreshToken, until: Date.now() + (+j.expiresIn || 3600) * 1000}; sess[x.uid] = x; return x; }
    function fbSignIn(user, pw) { return idt('signInWithPassword', {email: user + FB.mail, password: pw, returnSecureToken: true}).then(keepSess); }
    function saveRt(uid, rt) { var r = reg(); r.list.forEach(function (x) { if (x.cloud && x.cloud.uid === uid) x.cloud.rt = rt; }); saveReg(r); }
    // A fresh token for a cloud account (from its saved sign-in).
    function fbToken(a) {
        var x = sess[a.cloud.uid];
        if (x && Date.now() < x.until - 120000) return Promise.resolve(x.id);
        var rt = (x && x.rt) || a.cloud.rt;
        if (!rt) return Promise.reject(new Error('Please sign in again.'));
        return fetch('https://securetoken.googleapis.com/v1/token?key=' + FB.key, {method: 'POST', headers: {'Content-Type': 'application/x-www-form-urlencoded'}, body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(rt)})
            .catch(function () { throw new Error(NET); })
            .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) {
                if (!r.ok) throw new Error(fbMsg(j.error && j.error.message));
                var y = {uid: a.cloud.uid, id: j.id_token, rt: j.refresh_token, until: Date.now() + (+j.expires_in || 3600) * 1000};
                sess[y.uid] = y; if (y.rt !== a.cloud.rt) saveRt(y.uid, y.rt);
                return y.id;
            }); });
    }
    function dbCall(method, path, body, tok) {
        var o = {method: method};
        if (body !== undefined) { o.body = JSON.stringify(body); o.headers = {'Content-Type': 'application/json'}; }
        return fetch(FB.db + path + '.json' + (tok ? '?auth=' + encodeURIComponent(tok) : ''), o)
            .catch(function () { throw new Error(NET); })
            .then(function (r) { return r.json().catch(function () { return null; }).then(function (j) {
                if (!r.ok) throw new Error(r.status === 401 || r.status === 403 ? 'The account server refused that.' : 'Account server error (HTTP ' + r.status + ').');
                return j;
            }); });
    }
    // Sealing with AES-GCM: with a password or code (PBKDF2, like transfer codes) or with the raw key K.
    function rawKey(u8) { return crypto.subtle.importKey('raw', u8, 'AES-GCM', false, ['encrypt', 'decrypt']); }
    function seal(keyP, u8) {
        var iv = new Uint8Array(12); crypto.getRandomValues(iv);
        return Promise.resolve(keyP).then(function (k) { return crypto.subtle.encrypt({name: 'AES-GCM', iv: iv}, k, u8); })
            .then(function (c) { return {iv: u8ToB64(iv), c: u8ToB64(new Uint8Array(c))}; });
    }
    function unseal(keyP, iv, c) {
        return Promise.resolve(keyP).then(function (k) { return crypto.subtle.decrypt({name: 'AES-GCM', iv: b64ToU8(iv)}, k, b64ToU8(c)); })
            .then(function (b) { return new Uint8Array(b); });
    }
    function sealKw(K, pw) { var sl = newSalt(); return seal(dataKey(pw, sl), K).then(function (x) { return {s: sl, iv: x.iv, c: x.c}; }); }
    function sealPw(K, pw) { return seal(rawKey(K), new TextEncoder().encode(pw)).then(function (x) { return {pi: x.iv, pc: x.c}; }); }
    function sealCode(K) {
        var code = newRecCode(), sl = newSalt();
        return seal(dataKey(normRec(code), sl), K).then(function (x) { return {code: code, rec: {cs: sl, ci: x.iv, cc: x.c}}; });
    }
    function readK(tok, uid, pw) {
        return dbCall('GET', '/u/' + uid + '/kw', undefined, tok).then(function (kw) {
            if (!kw) throw new Error('This account has no recovery key.');
            return unseal(dataKey(pw, kw.s), kw.iv, kw.c);
        });
    }
    // New account keys: K, its sealed copies, and a recovery code (returned).
    function setupKeys(x, user, pw) {
        var K = new Uint8Array(32); crypto.getRandomValues(K);
        return Promise.all([sealKw(K, pw), sealPw(K, pw), sealCode(K)]).then(function (r) {
            return dbCall('PATCH', '/u/' + x.uid, {kw: r[0]}, x.id)
                .then(function () { return dbCall('PUT', '/rec/' + user, Object.assign({}, r[2].rec, r[1]), x.id); })
                .then(function () { return r[2].code; });
        });
    }
    // This browser's data for syncing, packed small (gzip) as one string.
    function cloudData() {
        var data = pack();
        Object.keys(data).forEach(function (k) { if (NO_SYNC.test(k) || String(data[k] || '').length > XFER_SKIP) delete data[k]; });
        var json = JSON.stringify(data);
        if (!window.CompressionStream) return Promise.resolve({s: 'j:' + json, json: json});
        return zip(new TextEncoder().encode(json)).then(function (u8) { return {s: 'z:' + u8ToB64(u8), json: json}; });
    }
    function readCloudData(str) {
        if (typeof str !== 'string') return Promise.resolve(null);
        if (str.indexOf('j:') === 0) return Promise.resolve(JSON.parse(str.slice(2)));
        if (str.indexOf('z:') === 0) return zip(b64ToU8(str.slice(2)), true).then(function (u8) { return JSON.parse(new TextDecoder().decode(u8)); });
        return Promise.resolve(null);
    }
    var lastSent = {};   // uid -> json last uploaded
    function profileOf(a) { var p = {n: a.name, c: a.color}; if (okPic(a.pic)) p.pic = a.pic; return p; }
    // Upload the signed-in cloud account's data if it changed.
    function cloudPush(force) {
        var a = current();
        if (!a || !a.cloud) return Promise.resolve();
        return cloudData().then(function (d) {
            d.json += JSON.stringify(profileOf(a));
            if (!force && lastSent[a.cloud.uid] === d.json) return;
            if (d.s.length > 3000000) throw new Error('Your saved data is too big to sync.');
            var v = Math.random().toString(36).slice(2, 10), tok;
            return fbToken(a).then(function (t) {
                tok = t;
                return dbCall('GET', '/u/' + a.cloud.uid + '/v', undefined, tok);
            }).then(function (sv) {
                // Saved from another computer since this one loaded it: don't overwrite the newer copy.
                if (sv && sv !== a.cloud.v && !force) { newerElsewhere(); throw new Error('Newer copy on another computer.'); }
                return dbCall('PATCH', '/u/' + a.cloud.uid, {d: d.s, p: profileOf(a), t: {'.sv': 'timestamp'}, v: v}, tok);
            }).then(function () {
                lastSent[a.cloud.uid] = d.json;
                var r = reg(), me2 = byId(r, a.id); if (me2) { me2.cloud.syncT = Date.now(); me2.cloud.v = v; saveReg(r); }
            });
        });
    }
    // Download a cloud account's saved data: {d: data or null, t, v, p}.
    function cloudPull(a, tok) {
        return dbCall('GET', '/u/' + a.cloud.uid, undefined, tok).then(function (u) {
            u = u || {};
            return readCloudData(u.d).then(function (d) { return {d: d, t: +u.t || 0, v: u.v || null, p: u.p || null}; });
        });
    }
    var warned = false;
    function newerElsewhere() {
        if (warned) return; warned = true;
        if (window.showNotification) showNotification('Saved on another computer', 'This account was used on another computer, so changes here are not being saved. Sign out and sign in again to get the newest desktop.', {app: 'Accounts', icon: 'fa-cloud', time: 15000});
    }
    // While a cloud account is signed in: check for changes every 30 seconds and when the tab is hidden.
    var syncTimer = null;
    function startSync() {
        if (syncTimer) return;
        syncTimer = setInterval(function () { cloudPush(false).catch(function () {}); }, 30000);
        document.addEventListener('visibilitychange', function () { if (document.hidden) cloudPush(false).catch(function () {}); });
        window.addEventListener('pagehide', function () { cloudPush(false).catch(function () {}); });
    }
    // Sign in by username: returns the local account entry (added to this browser if new) after storing
    // its cloud data where switching to it will load it.
    function cloudSignIn(user, pw) {
        return fbSignIn(user, pw).then(function (x) {
            return cloudPull({cloud: {uid: x.uid}}, x.id).then(function (got) {
                var r = reg(), a = null;
                r.list.forEach(function (y) { if (y.cloud && y.cloud.uid === x.uid) a = y; });
                var salt = newSalt();
                return hashPw(pw, salt).then(function (h) {
                    if (!a) {
                        if (r.list.length >= MAX) throw new Error('This browser already has ' + MAX + ' accounts.');
                        var name = (got.p && got.p.n) || user, n = 2, base = name;
                        while (/^guest$/i.test(name) || r.list.some(function (y) { return y.name.toLowerCase() === name.toLowerCase(); })) name = base.slice(0, 17) + ' ' + (n++);
                        a = {id: 'c' + x.uid.slice(0, 20), name: name, color: (got.p && got.p.c) || COLORS[0], made: Date.now(), counted: true, cloud: {u: user, uid: x.uid}};
                        if (got.p && okPic(got.p.pic)) a.pic = got.p.pic;
                        r.list.push(a);
                    }
                    a.salt = salt; a.hash = h; a.cloud.rt = x.rt; a.cloud.code = true;
                    // The cloud copy replaces this browser's saved copy of the account (unless it is the open one).
                    if (r.active !== a.id) { a.cloud.v = got.v; a.cloud.syncT = got.t; if (got.d) localStorage.setItem(BOX + a.id, JSON.stringify(got.d)); }
                    saveReg(r);
                    return {a: a, got: got};
                });
            });
        });
    }
    function cloudSignUp(user, pw) {
        return dbCall('GET', '/names/' + user).then(function (taken) {
            if (taken) throw new Error('That username is taken.');
            return idt('signUp', {email: user + FB.mail, password: pw, returnSecureToken: true}).then(keepSess);
        }).then(function (x) {
            return dbCall('PUT', '/names/' + user, x.uid, x.id)
                .catch(function (e) { return idt('delete', {idToken: x.id}).catch(function () {}).then(function () { throw new Error('That username is taken.'); }); })
                .then(function () { return setupKeys(x, user, pw); })
                .then(function (code) { return {x: x, code: code}; });
        });
    }
    // Reset a forgotten password with the recovery code. Resolves to a new recovery code.
    function cloudReset(user, code, newPw) {
        return dbCall('GET', '/rec/' + user).then(function (rec) {
            if (!rec || !rec.cc) throw new Error('That username has no recovery code.');
            return unseal(dataKey(normRec(code), rec.cs), rec.ci, rec.cc).catch(function () { throw new Error('That recovery code is wrong.'); }).then(function (K) {
                return unseal(rawKey(K), rec.pi, rec.pc).then(function (b) { return new TextDecoder().decode(b); }).then(function (oldPw) {
                    return fbSignIn(user, oldPw).then(function (x) { return setNewPw(x, user, K, newPw); });
                }).then(function (y) {
                    // The code was used: make a new one.
                    return sealCode(K).then(function (c) { return dbCall('PATCH', '/rec/' + user, c.rec, y.id).then(function () { return c.code; }); });
                });
            });
        });
    }
    // Change the Firebase password and re-seal K with it.
    function setNewPw(x, user, K, newPw) {
        return idt('update', {idToken: x.id, password: newPw, returnSecureToken: true}).then(function (j) {
            var y = keepSess({localId: x.uid, idToken: j.idToken, refreshToken: j.refreshToken, expiresIn: j.expiresIn});
            saveRt(y.uid, y.rt);
            return Promise.all([sealKw(K, newPw), sealPw(K, newPw)]).then(function (r) {
                return dbCall('PATCH', '/u/' + y.uid, {kw: r[0]}, y.id).then(function () { return dbCall('PATCH', '/rec/' + user, r[1], y.id); });
            }).then(function () { return y; });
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
        else if (!r.list.length) { if (mode === 'signin') drawCloudSignIn(); else drawCreate(); }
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
        if (onSignUp !== 'cloud' && r.list.length < MAX) h += '<button class="acc-pick acc-cloud"><div class="acc-av sm add"><i class="fas fa-at"></i></div><span>Sign in with username</span></button>';
        if (!onSignUp && r.list.length < MAX) h += '<button class="acc-pick acc-add"><div class="acc-av sm add"><i class="fas fa-plus"></i></div><span>Sign up</span></button>';
        if (onSignUp !== 'xfer' && r.list.length < MAX) h += '<button class="acc-pick acc-xfer"><div class="acc-av sm add"><i class="fas fa-right-to-bracket"></i></div><span>From another browser</span></button>';
        var box = panel.querySelector('.acc-others');
        box.innerHTML = h;
        box.querySelectorAll('.acc-pick').forEach(function (b) {
            b.onclick = function () { if (b.classList.contains('acc-add')) drawCreate(); else if (b.classList.contains('acc-cloud')) drawCloudSignIn(); else if (b.classList.contains('acc-xfer')) drawTransferIn(); else { chosen = b.dataset.id || null; drawSignIn(); } };
        });
    }

    function drawSignIn() {
        var r = reg(), a = chosen ? byId(r, chosen) : null;
        var main = panel.querySelector('.acc-main');
        var needPw = a && a.hash;
        main.innerHTML = avatar(a, 'lg') + '<div class="acc-name">' + (a ? esc(a.name) : 'Guest') + '</div>' +
            (a && a.cloud ? '<div class="acc-user">@' + esc(a.cloud.u) + '</div>' : '') +
            (needPw
                ? '<form class="acc-row"><input type="password" class="acc-in" placeholder="Password" autocomplete="current-password" maxlength="64"><button class="acc-go" title="Sign in"><i class="fas fa-arrow-right"></i></button></form>'
                : '<form class="acc-row"><button class="acc-btn">Sign in</button></form>') +
            '<div class="acc-msg"></div>' +
            (needPw ? '<button type="button" class="acc-link" id="acc-forgot">Forgot password?</button>' : '');
        if (needPw) main.querySelector('#acc-forgot').onclick = function () { if (a.cloud) drawForgotCloud(a.cloud.u); else drawForgot(a); };
        var f = main.querySelector('form');
        f.onsubmit = function (e) { e.preventDefault(); signIn(a, needPw ? main.querySelector('.acc-in').value : ''); };
        var inp = main.querySelector('.acc-in');
        setTimeout(function () { (inp || main.querySelector('.acc-btn')).focus(); }, 50);
        drawOthers();
    }

    function msg(t, bad) { var m = panel.querySelector('.acc-msg'); if (m) { m.textContent = t; m.classList.toggle('bad', !!bad); } }

    function wrongPw() {
        fails++;
        if (fails >= 5) { fails = 0; waitUntil = Date.now() + 30000; msg('Wrong password. Try again in 30 seconds.', true); }
        else msg('That password is wrong. Try again.', true);
        var i = panel.querySelector('.acc-in[type=password]'); if (i) { i.value = ''; i.focus(); }
    }
    // Replace the open account's things with newer ones from the cloud, then reload.
    function takeCloud(a, got) {
        clearLive(); unpack(got.d);
        var r = reg(), me2 = byId(r, a.id); if (me2) { me2.cloud.syncT = got.t; me2.cloud.v = got.v; saveReg(r); }
        sessionStorage.setItem('nebula_signed_in', a.id);
        msg('Loading your desktop…');
        setTimeout(function () { location.reload(); }, 150);
    }
    function signInCloud(a, pw) {
        busy = true; msg('Signing in…');
        checkPw(a, pw).then(function (ok) {
            if (ok && reg().active === a.id) {
                // The open account: go in, unless another computer saved newer things (checked quickly).
                var timer = new Promise(function (res) { setTimeout(res, 4000); });
                var check = fbToken(a).then(function (tok) {
                    return dbCall('GET', '/u/' + a.cloud.uid + '/v', undefined, tok).then(function (v) {
                        if (!v || v === a.cloud.v) return null;
                        return cloudPull(a, tok);
                    });
                }).catch(function () { return null; });
                return Promise.race([check, timer.then(function () { return null; })]).then(function (got) {
                    busy = false; fails = 0;
                    if (got && got.d) takeCloud(a, got); else goInto(a.id, false);
                });
            }
            // Another account, or the password changed on another computer: ask the account server.
            return cloudSignIn(a.cloud.u, pw).then(function (res) {
                busy = false; fails = 0;
                if (reg().active === a.id && res.got.d && res.got.v && res.got.v !== a.cloud.v) takeCloud(res.a, res.got);
                else goInto(res.a.id, false);
            });
        }).catch(function (e) {
            busy = false;
            if (/Wrong username or password/.test(e.message)) wrongPw(); else msg(e.message, true);
        });
    }

    function signIn(a, pw) {
        if (busy) return;
        if (Date.now() < waitUntil) { msg('Too many tries. Wait ' + Math.ceil((waitUntil - Date.now()) / 1000) + ' seconds.', true); return; }
        if (a && a.cloud) return signInCloud(a, pw);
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
        var cur0 = current();
        if (cur0 && cur0.cloud && cur0.id !== (id || null)) {
            msg('Saving…');
            cloudPush(false).catch(function () {}).then(function () { goIntoNow(id, fresh); });
            return;
        }
        goIntoNow(id, fresh);
    }
    function goIntoNow(id, fresh) {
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
        if (a && a.cloud) { startSync(); setTimeout(function () { cloudPush(false).catch(function () {}); }, 3000); }
        if (a && window.showNotification) setTimeout(function () { showNotification('Welcome back, ' + esc(a.name) + '!', 'You are signed in.', {app: 'Accounts', icon: 'fa-user'}); }, 700);
        if (a && a.hash && !a.rhash && !a.cloud && window.showNotification) setTimeout(function () { showNotification('Make a recovery code', 'Make one in the Account app, so you can reset a forgotten password.', {app: 'Accounts', icon: 'fa-key', time: 12000}); }, 2500);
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

    // ---------- cloud screens: sign in with username, sign up, forgot password ----------
    function drawCloudSignIn() {
        var main = panel.querySelector('.acc-main');
        main.innerHTML = '<div class="acc-av lg add"><i class="fas fa-user"></i></div><div class="acc-name">Sign in</div>' +
            '<form class="acc-form">' +
            '<input class="acc-in" id="acc-u" placeholder="Username" maxlength="20" autocomplete="username" autocapitalize="off" spellcheck="false">' +
            '<input class="acc-in" id="acc-pw" type="password" placeholder="Password" maxlength="64" autocomplete="current-password">' +
            '<div class="acc-row2"><button type="button" class="acc-btn ghost" id="acc-toup">Sign up</button><button class="acc-btn">Sign in</button></div>' +
            '</form><div class="acc-msg">Sign in with your username on any computer.</div>' +
            '<button type="button" class="acc-link" id="acc-forgot">Forgot password?</button>';
        main.querySelector('#acc-toup').onclick = drawCreate;
        main.querySelector('#acc-forgot').onclick = function () { drawForgotCloud(normUser(main.querySelector('#acc-u').value)); };
        main.querySelector('form').onsubmit = function (e) {
            e.preventDefault();
            var u = normUser(main.querySelector('#acc-u').value), pw = main.querySelector('#acc-pw').value;
            if (userErr(u)) return msg('Type your username.', true);
            if (!pw) return msg('Type your password.', true);
            if (busy) return;
            if (Date.now() < waitUntil) return msg('Too many tries. Wait ' + Math.ceil((waitUntil - Date.now()) / 1000) + ' seconds.', true);
            busy = true; msg('Signing in…');
            cloudSignIn(u, pw).then(function (res) {
                busy = false; fails = 0; chosen = res.a.id;
                goInto(res.a.id, false);
            }).catch(function (err) { busy = false; if (/Wrong username or password/.test(err.message)) wrongPw(); else msg(err.message, true); });
        };
        setTimeout(function () { main.querySelector('#acc-u').focus(); }, 50);
        drawOthers('cloud');
    }
    function drawForgotCloud(user) {
        var main = panel.querySelector('.acc-main');
        main.innerHTML = '<div class="acc-av lg add"><i class="fas fa-key"></i></div><div class="acc-name">Reset password</div>' +
            '<form class="acc-form">' +
            '<input class="acc-in" id="acc-u" placeholder="Username" maxlength="20" autocomplete="username" autocapitalize="off" spellcheck="false">' +
            '<input class="acc-in" id="acc-rc" placeholder="Recovery code (NREC-XXXX-XXXX-XXXX-XXXX)" maxlength="40" autocomplete="off" spellcheck="false">' +
            '<input class="acc-in" id="acc-np" type="password" placeholder="New password" maxlength="64" autocomplete="new-password">' +
            '<input class="acc-in" id="acc-np2" type="password" placeholder="Type the new password again" maxlength="64" autocomplete="new-password">' +
            '<div class="acc-row2"><button type="button" class="acc-btn ghost" id="acc-back">Back</button><button class="acc-btn">Reset password</button></div>' +
            '</form><div class="acc-msg">Type the recovery code you got when you made your account.</div>';
        main.querySelector('#acc-u').value = user || '';
        main.querySelector('#acc-back').onclick = function () { if (chosen && byId(reg(), chosen)) drawSignIn(); else drawCloudSignIn(); };
        main.querySelector('form').onsubmit = function (e) {
            e.preventDefault();
            var u = normUser(main.querySelector('#acc-u').value), c = main.querySelector('#acc-rc').value;
            var p = main.querySelector('#acc-np').value, p2 = main.querySelector('#acc-np2').value;
            if (userErr(u)) return msg('Type your username.', true);
            if (normRec(c).length !== 16) return msg('A recovery code has 16 letters and numbers after NREC.', true);
            if (p.length < 6) return msg('Use at least 6 characters for the new password.', true);
            if (p !== p2) return msg('The two passwords are different.', true);
            if (busy) return;
            if (Date.now() < waitUntil) return msg('Too many tries. Wait ' + Math.ceil((waitUntil - Date.now()) / 1000) + ' seconds.', true);
            busy = true; msg('Checking…');
            cloudReset(u, c, p).then(function (code) {
                return cloudSignIn(u, p).then(function (res) {
                    busy = false; fails = 0;
                    drawCode(code, 'Password changed! Here is your new recovery code', function () { goInto(res.a.id, false); });
                });
            }).catch(function (err) {
                busy = false;
                if (/recovery code is wrong/.test(err.message)) { fails++; if (fails >= 5) { fails = 0; waitUntil = Date.now() + 30000; } }
                msg(err.message, true);
            });
        };
        setTimeout(function () { main.querySelector(user ? '#acc-rc' : '#acc-u').focus(); }, 50);
        drawOthers('cloud');
    }
    function drawCreate() {
        var r = reg();
        var fromGuest = !r.active;
        var main = panel.querySelector('.acc-main');
        main.innerHTML = '<div class="acc-av lg add"><i class="fas fa-user-plus"></i></div><div class="acc-name">Sign up</div>' +
            '<form class="acc-form">' +
            '<input class="acc-in" id="acc-n" placeholder="Username" maxlength="20" autocomplete="username" autocapitalize="off" spellcheck="false">' +
            '<input class="acc-in" id="acc-p" type="password" placeholder="Password (6 or more characters)" maxlength="64" autocomplete="new-password">' +
            '<input class="acc-in" id="acc-p2" type="password" placeholder="Type the password again" maxlength="64" autocomplete="new-password">' +
            (fromGuest ? '<label class="acc-chk"><input type="checkbox" id="acc-keep" checked> Keep my current desktop, apps and settings</label>' : '') +
            '<div class="acc-row2"><button type="button" class="acc-btn ghost" id="acc-cancel">I have an account</button><button class="acc-btn">Sign up</button></div>' +
            '</form><div class="acc-msg">Free. Sign in with your username and password on any computer; your desktop, apps and settings come with you.</div>' +
            '<button type="button" class="acc-link" id="acc-local">Make an account for this browser only</button>';
        main.querySelector('#acc-cancel').onclick = function () { if (reg().list.length) { if (!chosen) chosen = reg().list[0].id; drawSignIn(); } else drawCloudSignIn(); };
        main.querySelector('#acc-local').onclick = drawCreateLocal;
        main.querySelector('form').onsubmit = function (e) {
            e.preventDefault();
            var typed = main.querySelector('#acc-n').value.trim(), u = normUser(typed);
            var p = main.querySelector('#acc-p').value, p2 = main.querySelector('#acc-p2').value;
            var keep = fromGuest && main.querySelector('#acc-keep').checked;
            var bad = userErr(u); if (bad) return msg(bad, true);
            if (/^guest$/i.test(u)) return msg('That username is taken.', true);
            if (p.length < 6) return msg('Use at least 6 characters for the password.', true);
            if (p !== p2) return msg('The two passwords are different.', true);
            if (reg().list.length >= MAX) return msg('This browser already has ' + MAX + ' accounts.', true);
            if (busy) return; busy = true; msg('Creating…');
            var made = null;
            cloudSignUp(u, p).then(function (res) {
                made = res;
                var salt = newSalt();
                return hashPw(p, salt).then(function (h) {
                    var r2 = reg(), name = typed, n = 2;
                    while (r2.list.some(function (x) { return x.name.toLowerCase() === name.toLowerCase(); })) name = typed.slice(0, 17) + ' ' + (n++);
                    var a = {id: 'c' + res.x.uid.slice(0, 20), name: name, color: COLORS[Math.floor(Math.random() * COLORS.length)], salt: salt, hash: h, made: Date.now(),
                             cloud: {u: u, uid: res.x.uid, rt: res.x.rt, code: true, syncT: 0}};
                    r2.list.push(a); saveReg(r2);
                    return a;
                });
            }).then(function (a) {
                busy = false; chosen = a.id;
                drawCode(made.code, 'Save your recovery code', function () {
                    if (keep) { var r3 = reg(); r3.active = a.id; saveReg(r3); hidePanel(); realUnlock.apply(window); afterIn(); }
                    else goInto(a.id, true);
                });
            }).catch(function (err) { busy = false; msg(err.message || 'Could not make the account.', true); });
        };
        setTimeout(function () { main.querySelector('#acc-n').focus(); }, 50);
        drawOthers(true);
    }

    function drawCreateLocal() {
        var r = reg();
        var fromGuest = !r.active;
        var main = panel.querySelector('.acc-main');
        main.innerHTML = '<div class="acc-av lg add"><i class="fas fa-user-plus"></i></div><div class="acc-name">Sign up</div>' +
            '<form class="acc-form">' +
            '<input class="acc-in" id="acc-n" placeholder="Name" maxlength="20" autocomplete="off">' +
            '<input class="acc-in" id="acc-p" type="password" placeholder="Password (optional)" maxlength="64" autocomplete="new-password">' +
            '<input class="acc-in" id="acc-p2" type="password" placeholder="Type the password again" maxlength="64" autocomplete="new-password">' +
            (fromGuest ? '<label class="acc-chk"><input type="checkbox" id="acc-keep" checked> Keep my current desktop, apps and settings</label>' : '') +
            '<div class="acc-row2"><button type="button" class="acc-btn ghost" id="acc-cancel">I have an account</button><button class="acc-btn">Sign up</button></div>' +
            '</form><div class="acc-msg">' + 'This account is saved in this browser only.' + '</div>' +
            '<button type="button" class="acc-link" id="acc-cloudup">Make one with a username instead (works on any computer)</button>';
        main.querySelector('#acc-cloudup').onclick = drawCreate;
        main.querySelector('#acc-cancel').onclick = function () { if (!reg().list.length) return drawCloudSignIn(); if (!chosen) chosen = reg().list[0].id; drawSignIn(); };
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
            // A cloud account's password may have been changed on another computer: ask the server.
            if (!ok && x.a.cloud && pw) return fbSignIn(x.a.cloud.u, pw).then(function () { return true; }, function () { return false; });
            return ok;
        }).then(function (ok) {
            if (!ok) return fail('Your current password is wrong.');
            return fn(x.r, x.a);
        }).catch(function (e) { return fail(e && e.message || 'Something went wrong.'); });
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
            return {name: a.name, color: a.color, pic: okPic(a.pic), colors: COLORS, made: a.made, hasPassword: !!a.hash, hasCode: !!(a.rhash || (a.cloud && a.cloud.code)),
                    count: reg().list.length, user: a.cloud ? a.cloud.u : null, syncT: a.cloud ? a.cloud.syncT || 0 : 0};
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
            var cur = me().a;
            if (cur && cur.cloud) {
                if (arg.remove) return Promise.resolve(fail('Username accounts always have a password.'));
                if (String(arg.password || '').length < 6) return Promise.resolve(fail('Use at least 6 characters.'));
                return withPw(arg.old, function (r, a) {
                    return fbSignIn(a.cloud.u, arg.old).then(function (x) {
                        return readK(x.id, x.uid, arg.old).then(function (K) { return setNewPw(x, a.cloud.u, K, arg.password); });
                    }).then(function () {
                        var salt = newSalt();
                        return hashPw(arg.password, salt).then(function (h) {
                            var r2 = reg(), a2 = byId(r2, a.id); a2.salt = salt; a2.hash = h; saveReg(r2);
                            return {ok: true, code: null};
                        });
                    });
                });
            }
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
                if (a.cloud) return fbSignIn(a.cloud.u, arg.old).then(function (x) {
                    return readK(x.id, x.uid, arg.old).then(sealCode).then(function (c) {
                        return dbCall('PATCH', '/rec/' + a.cloud.u, c.rec, x.id).then(function () { return {ok: true, code: c.code}; });
                    });
                });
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
        signOut: function () { cloudPush(false).catch(function () {}); setTimeout(function () { nebulaLock(); setTimeout(function () { showPanel(); }, 50); }, 50); return {ok: true}; },
        // {old, user, password}: give a browser-only account a username, so it works on any computer.
        goCloud: function (arg) {
            arg = arg || {};
            var u = normUser(arg.user), bad = userErr(u);
            if (bad) return Promise.resolve(fail(bad));
            if (String(arg.password || '').length < 6) return Promise.resolve(fail('Use at least 6 characters for the password.'));
            return withPw(arg.old, function (r, a) {
                if (a.cloud) return fail('This account already has a username.');
                return cloudSignUp(u, arg.password).then(function (res) {
                    var salt = newSalt();
                    return hashPw(arg.password, salt).then(function (h) {
                        var r2 = reg(), a2 = byId(r2, a.id);
                        a2.salt = salt; a2.hash = h; a2.rsalt = a2.rhash = null;
                        a2.cloud = {u: u, uid: res.x.uid, rt: res.x.rt, code: true, syncT: 0};
                        saveReg(r2);
                        return cloudPush(true).then(function () { startSync(); return {ok: true, code: res.code, user: u}; });
                    });
                });
            });
        },
        // Save to the cloud now.
        syncNow: function () {
            var a = me().a; if (!a || !a.cloud) return Promise.resolve(fail('This account has no username.'));
            return cloudPush(false).then(function () { return {ok: true, syncT: (me().a.cloud || {}).syncT}; }, function (e) { return fail(e.message); });
        },
        // {old, confirm: name}
        remove: function (arg) {
            var x = me(); if (!x.a) return Promise.resolve(fail('Not signed in.'));
            if (String(arg && arg.confirm || '').trim().toLowerCase() !== x.a.name.toLowerCase()) return Promise.resolve(fail('Type your account name exactly to confirm.'));
            if (x.a.cloud) return withPw(arg.old, function (r, a) {
                // Deletes the account everywhere: its saved data, username and sign-in.
                return fbSignIn(a.cloud.u, arg.old).then(function (y) {
                    return dbCall('DELETE', '/u/' + y.uid, undefined, y.id)
                        .then(function () { return dbCall('DELETE', '/rec/' + a.cloud.u, undefined, y.id); })
                        .then(function () { return dbCall('DELETE', '/names/' + a.cloud.u, undefined, y.id); })
                        .then(function () { return idt('delete', {idToken: y.id}); });
                }).then(function () { a.cloud = null; return removeLocal(); });
            });
            return withPw(arg.old, removeLocal);
            function removeLocal() {
                var r = reg(), a = byId(r, x.a.id);
                r.list = r.list.filter(function (y) { return y.id !== a.id; });
                r.active = null; saveReg(r);
                if (syncTimer) { clearInterval(syncTimer); syncTimer = null; }
                clearLive();                                    // this account's data is gone
                var g = null; try { g = JSON.parse(localStorage.getItem(BOX + 'guest')); } catch (e) {}
                unpack(g); localStorage.removeItem(BOX + 'guest');
                sessionStorage.removeItem('nebula_signed_in');
                setTimeout(function () { location.reload(); }, 300);
                return {ok: true};
            }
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
        var ca = current(); if (ca && ca.cloud) startSync();
        var r = reg();
        if (just && just === (r.active || 'guest')) setTimeout(function () { realUnlock.apply(window); afterIn(); }, 400);
    });
    if (document.readyState !== 'loading') drawStartUser();
})();
