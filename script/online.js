// Who's online, and how many accounts have been made, shown from the taskbar's people button.
// Nebula has no server, so this goes through ntfy.sh (the free relay Chat already uses):
// - every signed-in Nebula posts "I'm here" every 5 minutes while its tab is visible, and "bye"
//   when it closes; anyone heard from in the last 11 minutes counts as online;
// - each account is counted once (when it signs up, or for older accounts the next time they sign
//   in), as a running total. ntfy only keeps messages for 12 hours, so the latest total is posted
//   again every few hours by whoever is online, and each browser remembers the highest total seen.
// Only the account's nickname and colour are shared. The numbers can't be trusted like a real
// server's: anyone who knows the relay could post fake ones.
(function () {
    var TOPIC = 'https://ntfy.sh/nebulaos-k7q2-live';
    var BEAT_MS = 5 * 60000, ONLINE_MS = 11 * 60000, REPOST_MS = 4 * 3600000;
    var TOTAL_KEY = 'nebula_stats_total';                // shared by every account on this browser
    var sid = sessionStorage.getItem('nebula_live_sid');
    if (!sid) { sid = Math.random().toString(36).slice(2, 10); sessionStorage.setItem('nebula_live_sid', sid); }

    var people = {};          // session id -> {u, n, c, t}
    var total = +localStorage.getItem(TOTAL_KEY) || 0;
    var lastTotalPost = 0;    // when the running total was last seen on the relay (ms)
    var reachable = null;     // null = not known yet
    var lastId = null, es = null;

    function now() { return Date.now(); }
    function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
    function me() { return window.NebulaAccounts ? NebulaAccounts.who() : null; }
    function signedIn() { return !!me() && window.isDesktopActive; }

    function post(obj) {
        return fetch(TOPIC, {method: 'POST', body: JSON.stringify(obj)}).then(function (r) { reachable = r.ok; return r.ok; },
            function () { reachable = false; return false; });
    }
    function setTotal(n) {
        n = Math.floor(+n || 0);
        if (n > total && n < 1e7) { total = n; try { localStorage.setItem(TOTAL_KEY, String(total)); } catch (e) {} }
    }

    function handle(ev) {
        if (!ev || ev.event !== 'message') return;
        lastId = ev.id;
        var m; try { m = JSON.parse(ev.message); } catch (e) { return; }
        if (!m || typeof m !== 'object') return;
        var t = (ev.time || 0) * 1000;
        if (m.x === 'hb' && typeof m.s === 'string') {
            var p = people[m.s];
            if (!p || p.t < t) people[m.s] = {u: String(m.u || m.s).slice(0, 24), n: String(m.n || 'Someone').slice(0, 20), c: /^#[0-9a-f]{6}$/i.test(m.c) ? m.c : '#666', t: t};
        } else if (m.x === 'bye' && typeof m.s === 'string') {
            if (people[m.s] && people[m.s].t <= t) delete people[m.s];
        } else if ((m.x === 'total' || m.x === 'signup') && isFinite(m.n)) {
            setTotal(m.n);
            lastTotalPost = Math.max(lastTotalPost, t);
        }
        draw();
    }

    function online() {
        var cut = now() - ONLINE_MS, byUser = {}, w = me();
        Object.keys(people).forEach(function (s) {
            var p = people[s];
            if (p.t < cut) { delete people[s]; return; }
            if (!byUser[p.u] || byUser[p.u].t < p.t) byUser[p.u] = p;
        });
        if (w && signedIn()) byUser[w.id] = {u: w.id, n: w.name, c: w.color, t: now(), me: true};
        return Object.keys(byUser).map(function (k) { return byUser[k]; })
            .sort(function (a, b) { return (b.me ? 1 : 0) - (a.me ? 1 : 0) || a.n.localeCompare(b.n); });
    }

    // ---------- talking to the relay ----------
    function beat() {
        var w = me();
        if (!w || !window.isDesktopActive || document.visibilityState === 'hidden') return;
        post({x: 'hb', s: sid, u: w.id, n: w.name, c: w.color});
        if (!w.counted) {             // count this account once
            var n = total + 1;
            post({x: 'signup', n: n}).then(function (ok) {
                if (!ok) return;
                setTotal(n); lastTotalPost = now();
                NebulaAccounts.markCounted();
                draw();
            });
        }
    }
    function bye() {
        var body = JSON.stringify({x: 'bye', s: sid});
        try { fetch(TOPIC, {method: 'POST', body: body, keepalive: true}).catch(function () {}); }
        catch (e) { try { navigator.sendBeacon(TOPIC, new Blob([body], {type: 'text/plain'})); } catch (x) {} }
    }
    // Keep the total alive: ntfy forgets it after 12 hours.
    function keepTotal() {
        if (total > 0 && now() - lastTotalPost > REPOST_MS && reachable !== false && signedIn()) {
            lastTotalPost = now();
            post({x: 'total', n: total});
        }
    }
    function listen() {
        if (es) es.close();
        es = new EventSource(TOPIC + '/sse' + (lastId ? '?since=' + lastId : ''));
        es.onmessage = function (e) { try { handle(JSON.parse(e.data)); } catch (x) {} };
        es.onopen = function () { reachable = true; draw(); };
        es.onerror = function () { if (es.readyState === 2) setTimeout(listen, 15000); };
    }
    function start() {
        fetch(TOPIC + '/json?poll=1&since=12h').then(function (r) { return r.text(); }).then(function (t) {
            reachable = true;
            t.split('\n').forEach(function (line) { if (line) try { handle(JSON.parse(line)); } catch (e) {} });
        }).catch(function () { reachable = false; }).then(function () {
            draw();
            listen();
            beat();
            // Someone has to post the total again if nobody has lately; wait a bit so not everyone does.
            setTimeout(keepTotal, 5000 + Math.random() * 40000);
        });
        setInterval(beat, BEAT_MS);
        setInterval(keepTotal, 20 * 60000);
        setInterval(draw, 30000);
        document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') beat(); });
        window.addEventListener('pagehide', bye);
        // Say hello right after signing in, instead of waiting for the next beat.
        var was = false;
        setInterval(function () { var on = signedIn(); if (on && !was) beat(); was = on; }, 2000);
    }

    // ---------- the taskbar button and its flyout ----------
    function draw() {
        var list = online();
        var n = document.getElementById('tb-people-n');
        if (n) n.textContent = list.length ? String(list.length) : '';
        if (window.trayRerender) trayRerender('people');
    }
    function render() {
        var list = online();
        var rows = list.map(function (p) {
            return '<div class="tbp-row"><span class="tbp-av" style="background:' + p.c + '">' + esc(p.n.charAt(0).toUpperCase()) + '</span>' +
                '<span class="tbp-name">' + esc(p.n) + (p.me ? ' <small>(you)</small>' : '') + '</span><span class="tbp-dot"></span></div>';
        }).join('');
        return '<div class="tbp-head"><b>Online now</b><span>' + list.length + '</span></div>' +
            (reachable === false ? '<div class="tbp-note">Can\'t reach the online service right now, so only you are shown.</div>' : '') +
            '<div class="tbp-list">' + (rows || '<div class="tbp-note">Nobody yet.</div>') + '</div>' +
            '<div class="tbf-foot"><span><i class="fas fa-user-plus"></i>' + (total ? total.toLocaleString() + (total === 1 ? ' person has' : ' people have') + ' signed up' : 'Sign-ups: counting…') + '</span></div>';
    }
    if (window.trayRegister) trayRegister('people', render);
    window.NebulaOnline = {list: online, total: function () { return total; }};

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(start, 1500); });
    else setTimeout(start, 1500);
    setTimeout(draw, 500);
})();
