// Nebula accounts: free sign-in on the lock screen. Signing in (or up) is required to use the desktop.
// Accounts live in this browser only. Each account keeps its own desktop, apps, settings,
// chat identity and app data: the signed-in account's data sits in the normal storage keys,
// everyone else's is packed into one storage entry per account and swapped in at sign-in.
// Older Premium and Nitro unlocks were for the device, so they stay shared by every account.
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

    // ---------- helpers for packing and sealing data ----------
    var XFER_SKIP = 400000;   // app data bigger than this (per item) is not synced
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
    // Sealing with AES-GCM: with a password or code (PBKDF2) or with the raw key K.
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


    // ---------- Nitro keys (one use each, kept on the account) ----------
    // (Nebula Premium was removed; its keys can no longer be made or used.)
    // The owner (ADMIN_UIDS, also named in the database rules) makes keys in the Account app; they
    // are stored at keys/<id>. A signed-in username account redeems one: the key is marked as used
    // by that account and the perk is saved at perks/<uid>, so it works on any computer it signs
    // into. The database rules make sure each key is used once and only by the account it names.
    var ADMIN_UIDS = ['T8OFBxuUIFMJPK5YmoFuPGasuwc2'];   // the owner's account id (username: nebula)
    var KEY_ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    var KEY_KIND = {premium: {p: 'p', pre: 'PREM', id: 'P', name: 'Nebula Premium'}, nitro: {p: 'n', pre: 'NITRO', id: 'N', name: 'Nebula Nitro'}};
    // "PREM-ABCD-EFGH-JKLM" -> {id: "PABCDEFGHJKLM", perk: "premium"}; null if it is not one of these keys.
    function keyId(code) {
        var c = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
        var m = /^(PREM|NITRO)([A-Z0-9]{12})$/.exec(c);
        if (!m) return null;
        var perk = m[1] === 'PREM' ? 'premium' : 'nitro';
        return {id: KEY_KIND[perk].id + m[2], perk: perk};
    }
    function keyCode(id) {
        var perk = id.charAt(0) === 'P' ? 'premium' : 'nitro';
        return KEY_KIND[perk].pre + '-' + id.slice(1).match(/.{4}/g).join('-');
    }
    function isAdmin(a) { return !!(a && a.cloud && ADMIN_UIDS.indexOf(a.cloud.uid) !== -1); }
    function perksOf(a) { return (a && a.cloud && a.cloud.perks) || {}; }
    // Fetch the signed-in account's perks and remember them (so they also work offline).
    function loadPerks() {
        var a = current();
        if (!a || !a.cloud) return Promise.resolve({});
        return fbToken(a).then(function (tok) { return dbCall('GET', '/perks/' + a.cloud.uid, undefined, tok); }).then(function (p) {
            var got = {premium: !!(p && p.premium), nitro: !!(p && p.nitro)};
            var r = reg(), a2 = byId(r, a.id);
            if (a2 && a2.cloud && JSON.stringify(a2.cloud.perks || {}) !== JSON.stringify(got)) {
                a2.cloud.perks = got; saveReg(r); perksChanged();
            }
            return got;
        }).catch(function () { return perksOf(a); });
    }
    function perksChanged() {
        try { document.dispatchEvent(new CustomEvent('nebula-premium')); } catch (e) {}
        changed();
    }
    // Redeem a key on the signed-in account. Resolves to {ok, perk} or {ok: false, message}.
    function redeemKey(code) {
        var k = keyId(code), a = current();
        if (!k || k.perk !== 'nitro') return Promise.resolve(fail('That is not a valid Nitro key.'));
        if (!a || !a.cloud) return Promise.resolve(fail('Sign in with a username account first (Account app > Username), then use the key.'));
        if (perksOf(a)[k.perk]) return Promise.resolve(fail('This account already has ' + KEY_KIND[k.perk].name + '.'));
        var upd = {};
        upd['keys/' + k.id + '/u'] = a.cloud.uid;
        upd['keys/' + k.id + '/un'] = a.cloud.u;
        upd['keys/' + k.id + '/ut'] = {'.sv': 'timestamp'};
        upd['perks/' + a.cloud.uid + '/' + k.perk] = k.id;
        return fbToken(a).then(function (tok) { return dbCall('PATCH', '/', upd, tok); }).then(function () {
            return loadPerks().then(function () { return {ok: true, perk: k.perk}; });
        }, function (e) {
            if (/refused/.test(e.message)) return fail('That key is not valid, or it was already used.');
            return fail(e.message);
        });
    }
    function randomKeyBody() {
        var u = new Uint8Array(12); crypto.getRandomValues(u);
        var b = ''; for (var i = 0; i < 12; i++) b += KEY_ABC[u[i] % 32];
        return b;
    }


    // ---------- Firebase usage panel (owner only, on the desktop) ----------
    // Firebase doesn't let a web page read its real usage numbers, so this estimates the ones that
    // matter on the free (Spark) plan from what is stored: entry counts (cheap "shallow" reads) times
    // the average size of the newest few. Exact numbers: the Usage tab in the Firebase console.
    var SPARK = {storage: 1024 * 1024 * 1024, connections: 100};
    var CONSOLE_USAGE = 'https://console.firebase.google.com/project/nebula-chat-6ad9d/database/nebula-chat-6ad9d-default-rtdb/usage';
    function sizeOf(o) { try { return new Blob([JSON.stringify(o)]).size; } catch (e) { return 0; } }
    function fmtBytes(n) { return n >= 1073741824 ? (n / 1073741824).toFixed(2) + ' GB' : n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : n >= 1024 ? Math.round(n / 1024) + ' KB' : n + ' B'; }
    function ownerUsage() {
        var a = current();
        return fbToken(a).then(function (tok) {
            function g(path, q) {
                var u = FB.db + path + '.json?auth=' + encodeURIComponent(tok);
                Object.keys(q || {}).forEach(function (k) { u += '&' + k + '=' + encodeURIComponent(q[k]); });
                return fetch(u).then(function (r) { if (!r.ok) throw new Error(r.status === 401 || r.status === 403 ? 'rules' : 'HTTP ' + r.status); return r.json(); });
            }
            function count(path) { return g(path, {shallow: 'true'}).then(function (o) { return o ? Object.keys(o).length : 0; }); }
            function avg(path, n) { return g(path, {orderBy: '"$key"', limitToLast: n}).then(function (o) { var k = Object.keys(o || {}); return k.length ? k.reduce(function (t, x) { return t + sizeOf(o[x]) + x.length; }, 0) / k.length : 0; }); }
            var slot = String(Math.floor(Date.now() / 300000));
            return Promise.all([
                count('/e'), avg('/e', 100), count('/f'), avg('/f', 2), count('/u'), avg('/u', 5),
                count('/names'), g('/stats/total'), count('/on/' + slot), count('/on/' + (slot - 1)), g('/keys', {shallow: 'true'})
            ]).then(function (r) {
                var keys = r[10] ? Object.keys(r[10]).length : 0;
                var parts = {messages: r[0] * r[1], pictures: r[2] * r[3], accounts: r[4] * r[5]};
                var total = parts.messages + parts.pictures + parts.accounts + 200000;   // + names, keys, rules etc.
                return {messages: r[0], pictures: r[2], saved: r[4], users: r[6], signups: r[7] || 0, online: Math.max(r[8], r[9]), keys: keys,
                        parts: parts, storage: total, t: Date.now()};
            });
        });
    }
    var usageBox = null, usageBusy = false;
    function drawUsage(force) {
        var a = current();
        if (!isAdmin(a) || !window.isDesktopActive) { if (usageBox) usageBox.hidden = true; return; }
        if (!usageBox) {
            usageBox = document.createElement('div');
            usageBox.id = 'acc-usage';
            usageBox.innerHTML = '<div class="au-head"><b>Firebase usage</b><span class="au-sub">free plan · only you see this</span><button class="au-btn au-min" title="Hide">&minus;</button></div><div class="au-body">Loading…</div>';
            document.body.appendChild(usageBox);
            usageBox.querySelector('.au-min').onclick = function () { usageBox.classList.toggle('min'); try { localStorage.setItem('nebula_usage_min', usageBox.classList.contains('min') ? '1' : ''); } catch (e) {} };
            if (localStorage.getItem('nebula_usage_min')) usageBox.classList.add('min');
        }
        usageBox.hidden = false;
        if (usageBusy || (!force && usageBox.__t && Date.now() - usageBox.__t < 600000)) return;
        usageBusy = true;
        ownerUsage().then(function (u) {
            usageBusy = false; usageBox.__t = u.t;
            function bar(label, used, max, text) {
                var pc = Math.min(100, used / max * 100), cls = pc > 85 ? 'bad' : pc > 60 ? 'warn' : '';
                return '<div class="au-row"><div class="au-l"><span>' + label + '</span><span>' + text + '</span></div><div class="au-bar"><i class="' + cls + '" style="width:' + Math.max(1, pc).toFixed(1) + '%"></i></div></div>';
            }
            usageBox.querySelector('.au-body').innerHTML =
                bar('Stored data (estimate)', u.storage, SPARK.storage, fmtBytes(u.storage) + ' / 1 GB') +
                bar('People online now', u.online, SPARK.connections, u.online + ' / 100 live') +
                '<div class="au-grid">' +
                    '<span>Messages kept</span><b>' + u.messages.toLocaleString() + '</b>' +
                    '<span>Pictures kept</span><b>' + u.pictures.toLocaleString() + ' (' + fmtBytes(u.parts.pictures) + ')</b>' +
                    '<span>Username accounts</span><b>' + u.users.toLocaleString() + '</b>' +
                    '<span>Saved desktops</span><b>' + u.saved.toLocaleString() + ' (' + fmtBytes(u.parts.accounts) + ')</b>' +
                    '<span>Sign-ups (all time)</span><b>' + (+u.signups).toLocaleString() + '</b>' +
                    '<span>Nitro keys made</span><b>' + u.keys + '</b>' +
                '</div>' +
                '<div class="au-note">Downloads (10 GB a month) and exact numbers are only in the Firebase console. Over 100 people online still works: extra people check every few seconds.</div>' +
                '<div class="au-foot"><span>Updated ' + new Date(u.t).toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'}) + '</span><button class="au-btn au-ref">Refresh</button><a class="au-btn" href="' + CONSOLE_USAGE + '" target="_blank" rel="noopener">Exact usage</a></div>';
            usageBox.querySelector('.au-ref').onclick = function () { usageBox.querySelector('.au-body').style.opacity = '.5'; drawUsage(true); };
        }).catch(function (e) {
            usageBusy = false;
            usageBox.querySelector('.au-body').style.opacity = '';
            usageBox.querySelector('.au-body').innerHTML = /rules/.test(e.message)
                ? 'The database rules don\'t let this account read usage yet. Publish the newest rules (script/Apps/Chat/firebase-rules.json).'
                : 'Could not reach Firebase. <button class="au-btn au-ref">Try again</button>';
            var b = usageBox.querySelector('.au-ref'); if (b) b.onclick = function () { drawUsage(true); };
        });
    }
    setInterval(function () { drawUsage(false); }, 30000);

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
        // Only two screens: sign in (username + password) and sign up.
        if (mode === 'signup' || (!mode && !r.list.length)) drawCreate();
        else drawCloudSignIn();
        document.getElementById('lock-screen').classList.add('acc-open');
    }
    function hidePanel() { document.getElementById('lock-screen').classList.remove('acc-open'); }

    // The side list of accounts is gone: there are only the sign-in and sign-up screens.
    function drawOthers() { panel.querySelector('.acc-others').innerHTML = ''; }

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
            main.querySelector('#acc-back').onclick = drawCloudSignIn;
            return;
        }
        main.innerHTML = avatar(a, 'lg') + '<div class="acc-name">Reset password</div>' +
            '<form class="acc-form">' +
            '<input class="acc-in" id="acc-rc" placeholder="Recovery code (NREC-XXXX-XXXX-XXXX-XXXX)" maxlength="40" autocomplete="off" spellcheck="false">' +
            '<input class="acc-in" id="acc-np" type="password" placeholder="New password" maxlength="64" autocomplete="new-password">' +
            '<input class="acc-in" id="acc-np2" type="password" placeholder="Type the new password again" maxlength="64" autocomplete="new-password">' +
            '<div class="acc-row2"><button type="button" class="acc-btn ghost" id="acc-back">Back</button><button class="acc-btn">Reset password</button></div>' +
            '</form><div class="acc-msg">Type the recovery code you got when you made this account.</div>';
        main.querySelector('#acc-back').onclick = drawCloudSignIn;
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
        try { localStorage.setItem('nebula_last_active', String(Date.now())); } catch (e) {}
        var a = current();
        if (a && a.cloud) { startSync(); setTimeout(function () { cloudPush(false).catch(function () {}); }, 3000); loadPerks(); }
        if (isAdmin(a)) setTimeout(function () { drawUsage(true); }, 1500);
        if (a && window.showNotification) setTimeout(function () { showNotification('Welcome back, ' + esc(a.name) + '!', 'You are signed in.', {app: 'Accounts', icon: 'fa-user'}); }, 700);
        if (a && !a.cloud && window.showNotification) setTimeout(function () { showNotification('Add a username', 'This account only works in this browser. Open the Account app and add a username to sign in on any computer.', {app: 'Accounts', icon: 'fa-at', time: 15000}); }, 2500);
        else if (a && a.hash && !a.rhash && !a.cloud && window.showNotification) setTimeout(function () { showNotification('Make a recovery code', 'Make one in the Account app, so you can reset a forgotten password.', {app: 'Accounts', icon: 'fa-key', time: 12000}); }, 2500);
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
        var last = chosen ? byId(reg(), chosen) : null;
        if (last) main.querySelector('#acc-u').value = last.cloud ? last.cloud.u : last.name;
        main.querySelector('#acc-forgot').onclick = function () {
            var typed = main.querySelector('#acc-u').value, loc = localByName(typed);
            if (loc) { chosen = loc.id; drawForgot(loc); } else drawForgotCloud(normUser(typed));
        };
        main.querySelector('form').onsubmit = function (e) {
            e.preventDefault();
            var typed = main.querySelector('#acc-u').value, u = normUser(typed), pw = main.querySelector('#acc-pw').value;
            // A username account already in this browser, or an older account made only in this browser.
            var here = null; reg().list.forEach(function (x) { if (x.cloud && x.cloud.u === u) here = x; });
            var loc = here ? null : localByName(typed);
            if (here || loc) { chosen = (here || loc).id; return signIn(here || loc, pw); }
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
    // An older account made only in this browser, found by its name.
    function localByName(name) {
        var n = String(name || '').trim().toLowerCase(), hit = null;
        if (!n) return null;
        reg().list.forEach(function (x) { if (!x.cloud && x.name.toLowerCase() === n) hit = x; });
        return hit;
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
        main.querySelector('#acc-back').onclick = drawCloudSignIn;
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
            '</form><div class="acc-msg">Free. Sign in with your username and password on any computer; your desktop, apps and settings come with you.</div>';
        main.querySelector('#acc-cancel').onclick = drawCloudSignIn;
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
        try { localStorage.setItem('nebula_last_active', '0'); } catch (e) {}   // reloading must not skip the lock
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
        // Premium and Nitro on this account: {premium, nitro, admin}.
        perks: function () { var a = me().a, p = perksOf(a); return {premium: !!p.premium, nitro: !!p.nitro, admin: isAdmin(a), cloud: !!(a && a.cloud)}; },
        redeemKey: function (arg) { return redeemKey(arg && arg.code); },
        // Owner only (the database refuses everyone else): make, list and delete keys.
        makeKey: function (arg) {
            var a = me().a, kind = KEY_KIND[arg && arg.perk];
            if (!isAdmin(a)) return Promise.resolve(fail('Only the owner can make keys.'));
            if (!kind || arg.perk !== 'nitro') return Promise.resolve(fail('Only Nitro keys can be made.'));
            var id = kind.id + randomKeyBody(), note = String(arg.note || '').slice(0, 40);
            var rec = {k: kind.p, m: {'.sv': 'timestamp'}}; if (note) rec.note = note;
            return fbToken(a).then(function (tok) { return dbCall('PUT', '/keys/' + id, rec, tok); })
                .then(function () { return {ok: true, code: keyCode(id)}; }, function (e) { return fail(e.message); });
        },
        listKeys: function () {
            var a = me().a;
            if (!isAdmin(a)) return Promise.resolve(fail('Only the owner can see keys.'));
            return fbToken(a).then(function (tok) { return dbCall('GET', '/keys', undefined, tok); }).then(function (o) {
                var list = Object.keys(o || {}).map(function (id) {
                    var x = o[id] || {};
                    return {code: keyCode(id), perk: x.k === 'p' ? 'premium' : 'nitro', made: +x.m || 0, note: x.note || '', used: !!x.u, by: x.un || '', usedAt: +x.ut || 0};
                }).sort(function (p, q) { return q.made - p.made; });
                return {ok: true, keys: list};
            }, function (e) { return fail(e.message); });
        },
        deleteKey: function (arg) {
            var a = me().a, k = keyId(arg && arg.code);
            if (!isAdmin(a)) return Promise.resolve(fail('Only the owner can delete keys.'));
            if (!k) return Promise.resolve(fail('That is not a key.'));
            return fbToken(a).then(function (tok) { return dbCall('DELETE', '/keys/' + k.id, undefined, tok); })
                .then(function () { return {ok: true}; }, function (e) { return fail(e.message); });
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
            who: function () { var a = me().a; return a ? {name: a.name, color: a.color, pic: okPic(a.pic), nitro: !!perksOf(a).nitro, cloud: !!a.cloud} : null; },
            redeemNitro: function (arg) {
                var k = keyId(arg && arg.code);
                if (!k || k.perk !== 'nitro') return Promise.resolve(fail('That is not a Nitro key.'));
                return redeemKey(arg.code);
            },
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
        var ca = current(); if (ca && ca.cloud) { startSync(); setTimeout(loadPerks, 2000); }
        var r = reg();
        if (just && just === (r.active || 'guest')) { setTimeout(function () { realUnlock.apply(window); afterIn(); }, 400); return; }
        // Used within the lock time (or locking is off): go straight back to the desktop.
        var last = +localStorage.getItem('nebula_last_active') || 0, ms = window.nebulaLockMs ? nebulaLockMs() : 600000;
        if (r.active && byId(r, r.active) && last && (!ms || Date.now() - last < ms)) setTimeout(function () { realUnlock.apply(window); afterIn(); }, 400);
    });
    if (document.readyState !== 'loading') drawStartUser();
})();
