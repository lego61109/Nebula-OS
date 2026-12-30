// Who's online, and how many accounts have been made, shown from the taskbar's people button.
// This uses the same Firebase database as Chat (signed in the same anonymous way, sharing Chat's
// saved sign-in):
// - every signed-in Nebula writes "I'm here" (its account's nickname and colour) every 5 minutes
//   while its tab is visible, under on/<5-minute slot>/<account id>. Anyone seen in this slot or
//   the one before counts as online, so nobody has to clean up after a closed tab;
// - the count is read with a "shallow" query (names only, no details), and less often when many
//   people are on, to stay inside the free plan's download allowance. The full list (up to 40) is
//   only read when the flyout is opened;
// - each account is counted once into stats/total, which the database only lets go up by one.
(function () {
    var FB = {key: 'AIzaSyA9XVZnAIfsQOOoFlRKy-tj4-9Cj39DEXo', db: 'https://nebula-chat-6ad9d-default-rtdb.firebaseio.com'};
    var SLOT_MS = 5 * 60000, BEAT_MS = 5 * 60000;
    var TOTAL_KEY = 'nebula_stats_total';                // shared by every account on this browser

    var people = {};          // account id -> {u, n, c, t}  (from the last full read)
    var ids = {};             // account id -> true          (from the last count)
    var total = +localStorage.getItem(TOTAL_KEY) || 0;
    var reachable = null;     // null = not known yet
    var skew = 0;             // server time - this computer's time
    var tok = null, tokUntil = 0, uid = null, tokP = null;

    function now() { return Date.now() + skew; }
    function slot(ms) { return String(Math.floor(ms / SLOT_MS)); }
    function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
    function me() { return window.NebulaAccounts ? NebulaAccounts.who() : null; }
    function signedIn() { return !!me() && window.isDesktopActive; }
    function okId(id) { return /^[A-Za-z0-9_-]{1,32}$/.test(id || ''); }

    // ---------- talking to the database ----------
    function saved() { try { return JSON.parse(localStorage.getItem('cord3_fbauth')) || {}; } catch (e) { return {}; } }
    function token(fresh) {
        if (!fresh && tok && Date.now() < tokUntil - 120000) return Promise.resolve(tok);
        if (tokP) return tokP;
        var rt = saved().rt;
        var p = rt ? fetch('https://securetoken.googleapis.com/v1/token?key=' + FB.key, {method: 'POST', headers: {'Content-Type': 'application/x-www-form-urlencoded'}, body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(rt)})
            .then(function (r) { if (!r.ok) throw new Error('refresh'); return r.json(); })
            .then(function (j) { return {id: j.id_token, rt: j.refresh_token, exp: +j.expires_in, uid: j.user_id}; }) : Promise.reject(new Error('none'));
        p = p.catch(function () {
            return fetch('https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=' + FB.key, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: '{"returnSecureToken":true}'})
                .then(function (r) { if (!r.ok) throw new Error('signup'); return r.json(); })
                .then(function (j) { return {id: j.idToken, rt: j.refreshToken, exp: +j.expiresIn, uid: j.localId}; });
        });
        tokP = p.then(function (t) {
            tok = t.id; uid = t.uid; tokUntil = Date.now() + (t.exp || 3600) * 1000;
            try { localStorage.setItem('cord3_fbauth', JSON.stringify({rt: t.rt})); } catch (e) {}
            tokP = null; return tok;
        }, function (e) { tokP = null; throw e; });
        return tokP;
    }
    function call(method, path, q, body, keep) {
        return token().then(function (t) {
            var u = FB.db + path + '.json?auth=' + encodeURIComponent(t);
            Object.keys(q || {}).forEach(function (k) { u += '&' + k + '=' + encodeURIComponent(q[k]); });
            var o = {method: method};
            if (keep) o.keepalive = true;
            if (body !== undefined) { o.body = JSON.stringify(body); o.headers = {'Content-Type': 'application/json'}; }
            return fetch(u, o);
        }).then(function (r) {
            reachable = true;
            if (r.status === 401) tokUntil = 0;
            if (!r.ok) throw new Error('HTTP ' + r.status);
            return r.json();
        }, function (e) { if (!/HTTP/.test(e.message)) reachable = false; throw e; });
    }
    // The database's number is the real one: use it even if this browser remembers a bigger one.
    function setTotal(n) {
        n = Math.floor(+n || 0);
        if (n >= 0 && n < 1e7) { total = n; try { localStorage.setItem(TOTAL_KEY, String(total)); } catch (e) {} }
    }

    function online() {
        var list = {}, w = me();
        Object.keys(ids).forEach(function (k) {
            var p = people[k];
            list[k] = p ? {u: k, n: p.n, c: p.c, t: p.t} : {u: k, n: 'Someone', c: '#666', t: 0, unknown: true};
        });
        if (w && signedIn()) list[w.id] = {u: w.id, n: w.name, c: w.color, t: now(), me: true};
        return Object.keys(list).map(function (k) { return list[k]; })
            .sort(function (a, b) { return (b.me ? 1 : 0) - (a.me ? 1 : 0) || (a.unknown ? 1 : 0) - (b.unknown ? 1 : 0) || a.n.localeCompare(b.n); });
    }

    // ---------- heartbeat, count, list ----------
    var lastBeatSlot = null;
    function beat() {
        var w = me();
        if (!w || !okId(w.id) || !window.isDesktopActive || document.visibilityState === 'hidden') return;
        var s = slot(now());
        call('PUT', '/on/' + s + '/' + w.id, null, {a: uid || 'x', n: String(w.name).slice(0, 20), c: String(w.color).slice(0, 20), t: {'.sv': 'timestamp'}}).then(function (r) {
            if (r && r.t) skew = r.t - Date.now();
            lastBeatSlot = s; ids[w.id] = true;
        }).catch(function () {
            // uid unknown until the first token: try once more with it.
            if (uid && lastBeatSlot !== s) call('PUT', '/on/' + s + '/' + w.id, null, {a: uid, n: String(w.name).slice(0, 20), c: String(w.color).slice(0, 20), t: {'.sv': 'timestamp'}}).then(function () { lastBeatSlot = s; }).catch(function () {});
        });
        if (!w.counted) countMe();
    }
    function countMe() {
        call('GET', '/stats/total').then(function (cur) {
            var n = cur == null ? (total > 0 && total < 2000 ? total : 0) + 1 : +cur + 1;
            return call('PUT', '/stats/total', null, n).then(function () {
                setTotal(n); NebulaAccounts.markCounted(); draw();
            });
        }).catch(function () {});       // someone else counted at the same moment: try at the next beat
    }
    function bye() {
        var w = me();
        if (!w || !okId(w.id) || !tok || lastBeatSlot === null) return;
        call('DELETE', '/on/' + lastBeatSlot + '/' + w.id, null, undefined, true).catch(function () {});
    }
    // The count: names only, from this slot and the one before.
    var nextCount = 0;
    function count() {
        if (!signedIn() || document.visibilityState === 'hidden' || Date.now() < nextCount) return;
        var t = now(), a = slot(t), b = slot(t - SLOT_MS);
        nextCount = Date.now() + 120000;
        Promise.all([call('GET', '/on/' + a, {shallow: 'true'}), call('GET', '/on/' + b, {shallow: 'true'})]).then(function (r) {
            var got = {};
            r.forEach(function (o) { Object.keys(o || {}).forEach(function (k) { got[k] = true; }); });
            ids = got;
            var n = Object.keys(got).length;
            // More people: check less often (about 4 seconds per person, at least every 2 minutes).
            nextCount = Date.now() + Math.max(120000, n * 4000);
            draw();
        }).catch(function () { draw(); });
        if (Math.random() < 0.03) cleanup();
    }
    // The full list, only when the flyout opens (and at most once a minute).
    var lastList = 0;
    function loadList() {
        if (Date.now() - lastList < 60000) return;
        lastList = Date.now();
        var t = now();
        Promise.all([slot(t), slot(t - SLOT_MS)].map(function (s) {
            return call('GET', '/on/' + s, {orderBy: '"t"', limitToLast: 40}).catch(function () { return null; });
        })).then(function (r) {
            r.forEach(function (o) {
                Object.keys(o || {}).forEach(function (k) {
                    var p = o[k]; if (!p) return;
                    ids[k] = true;
                    if (!people[k] || people[k].t < p.t) people[k] = {n: String(p.n || 'Someone').slice(0, 20), c: /^#[0-9a-f]{6}$/i.test(p.c) ? p.c : '#666', t: +p.t || 0};
                });
            });
            draw();
        });
        call('GET', '/stats/total').then(function (n) { if (n != null) setTotal(n); draw(); }).catch(function () {});
    }
    // Now and then, someone removes old slots so the database doesn't fill up.
    function cleanup() {
        var keep = +slot(now()) - 2;
        call('GET', '/on', {shallow: 'true'}).then(function (o) {
            Object.keys(o || {}).filter(function (s) { return +s < keep; }).slice(0, 5).forEach(function (s) {
                call('GET', '/on/' + s, {shallow: 'true'}).then(function (ks) {
                    var del = {}; Object.keys(ks || {}).slice(0, 200).forEach(function (k) { del[k] = null; });
                    if (Object.keys(del).length) return call('PATCH', '/on/' + s, null, del);
                }).catch(function () {});
            });
        }).catch(function () {});
    }
    function start() {
        token().catch(function () { reachable = false; }).then(function () {
            beat(); count(); draw();
            call('GET', '/stats/total').then(function (n) {
                if (n == null) {
                    if (total > 2000) setTotal(0);       // a number nobody can have reached yet
                    if (total > 0) return call('PUT', '/stats/total', null, total).catch(function () {});   // carry over the old total
                    return;
                }
                setTotal(n); draw();
            }).catch(function () {});
        });
        setInterval(beat, BEAT_MS);
        setInterval(count, 30000);
        setInterval(draw, 30000);
        document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') { beat(); count(); } });
        window.addEventListener('pagehide', bye);
        // Say hello right after signing in, instead of waiting for the next beat.
        var was = false;
        setInterval(function () { var on = signedIn(); if (on && !was) { beat(); nextCount = 0; setTimeout(count, 1500); } was = on; }, 2000);
    }

    // ---------- the taskbar button and its flyout ----------
    function draw() {
        var list = online();
        var n = document.getElementById('tb-people-n');
        if (n) n.textContent = list.length ? String(list.length) : '';
        if (window.trayRerender) trayRerender('people');
    }
    function render() {
        loadList();
        var list = online();
        var more = list.filter(function (p) { return p.unknown; }).length;
        var rows = list.filter(function (p) { return !p.unknown; }).map(function (p) {
            return '<div class="tbp-row"><span class="tbp-av" style="background:' + p.c + '">' + esc(p.n.charAt(0).toUpperCase()) + '</span>' +
                '<span class="tbp-name">' + esc(p.n) + (p.me ? ' <small>(you)</small>' : '') + '</span><span class="tbp-dot"></span></div>';
        }).join('');
        return '<div class="tbp-head"><b>Online now</b><span>' + list.length + '</span></div>' +
            (reachable === false ? '<div class="tbp-note">Can\'t reach the online service right now, so only you are shown.</div>' : '') +
            '<div class="tbp-list">' + (rows || '<div class="tbp-note">Nobody yet.</div>') + '</div>' +
            (more ? '<div class="tbp-note">and ' + more + ' more</div>' : '') +
            '<div class="tbf-foot"><span><i class="fas fa-user-plus"></i>' + (total ? total.toLocaleString() + (total === 1 ? ' person has' : ' people have') + ' signed up' : 'Sign-ups: counting…') + '</span></div>';
    }
    if (window.trayRegister) trayRegister('people', render);
    window.NebulaOnline = {list: online, total: function () { return total; }};

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(start, 1500); });
    else setTimeout(start, 1500);
    setTimeout(draw, 500);
})();
