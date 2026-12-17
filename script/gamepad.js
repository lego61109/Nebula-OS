// Controller support (Xbox, PlayStation, Switch Pro and most USB/Bluetooth pads).
//   Left stick      move the on-screen cursor        A / Cross       click (or open the picked tile)
//   Right stick     scroll                            B / Circle      back (close menu / minimize app)
//   D-pad           move between tiles on the home    Y / Triangle    all apps
//   LB / RB         switch between open apps              X / Square      start menu
//   Start / Menu    start menu                        View / Select   all apps
//   Home (or Start + Select together)                 go to the home screen
// The cursor hides when the stick is left alone. While a game is open, the face buttons are left
// to the game unless the cursor is showing, so games that read the controller still work.
(function () {
    var DEAD = 0.18, HIDE_MS = 4000;
    var cur = null, x = innerWidth / 2, y = innerHeight / 2, lastMove = 0, lastHover = null;
    var prev = {}, repeatAt = {}, running = false, connected = 0;

    function cfg() { return window.sysConfig || {}; }
    function enabled() { return cfg().padOff !== true; }
    function speed() { return (parseFloat(cfg().padSpeed) || 1) * 14; }

    function cursor() {
        if (cur) return cur;
        cur = document.createElement('div');
        cur.id = 'pad-cursor';
        cur.setAttribute('aria-hidden', 'true');
        document.body.appendChild(cur);
        return cur;
    }
    function showCursor() {
        lastMove = performance.now();
        var c = cursor();
        c.style.transform = 'translate(' + (x - 11) + 'px,' + (y - 11) + 'px)';
        c.classList.add('on');
    }
    function cursorOn() { return cur && cur.classList.contains('on'); }

    // Find the element under a point, going into same-origin frames (apps opened from the OS).
    function deepAt(px, py) {
        var doc = document, el = doc.elementFromPoint(px, py), fx = px, fy = py;
        for (var i = 0; i < 5 && el && el.tagName === 'IFRAME'; i++) {
            var d = null;
            try { d = el.contentDocument; } catch (e) {}
            if (!d) break;
            var r = el.getBoundingClientRect();
            fx -= r.left; fy -= r.top;
            var inner = d.elementFromPoint(fx, fy);
            if (!inner) break;
            doc = d; el = inner;
        }
        return el ? {el: el, x: fx, y: fy, doc: doc} : null;
    }

    function fire(el, type, cx, cy, Ctor) {
        var win = (el.ownerDocument && el.ownerDocument.defaultView) || window;
        var C = (Ctor && win[Ctor]) || win.MouseEvent;
        try { el.dispatchEvent(new C(type, {bubbles: true, cancelable: true, view: win, clientX: cx, clientY: cy, button: 0, buttons: type === 'mouseup' || type === 'click' ? 0 : 1, pointerType: 'mouse', isPrimary: true})); } catch (e) {}
    }

    function hover() {
        var h = deepAt(x, y);
        var el = h && h.el;
        if (el === lastHover) { if (el) fire(el, 'mousemove', h.x, h.y); return; }
        if (lastHover) { fire(lastHover, 'mouseout', h ? h.x : 0, h ? h.y : 0); fire(lastHover, 'pointerleave', 0, 0, 'PointerEvent'); }
        lastHover = el;
        if (el) { fire(el, 'pointerover', h.x, h.y, 'PointerEvent'); fire(el, 'mouseover', h.x, h.y); fire(el, 'mousemove', h.x, h.y); }
        cursor().classList.toggle('link', !!(el && el.closest && el.closest('a,button,[onclick],input,select,textarea,label,.ch-tile,.ch-card,.ch-q,.desktop-app,.dock-item,.drawer-item,.pinned-item,[role=button]')));
    }

    function click() {
        var h = deepAt(x, y);
        if (!h) return;
        var el = h.el;
        cur.classList.add('press');
        setTimeout(function () { cur && cur.classList.remove('press'); }, 140);
        fire(el, 'pointerdown', h.x, h.y, 'PointerEvent');
        fire(el, 'mousedown', h.x, h.y);
        if (el.focus) try { el.focus({preventScroll: true}); } catch (e) {}
        fire(el, 'pointerup', h.x, h.y, 'PointerEvent');
        fire(el, 'mouseup', h.x, h.y);
        if (el.click && /^(INPUT|SELECT|TEXTAREA|BUTTON|A|LABEL)$/.test(el.tagName)) el.click();
        else fire(el, 'click', h.x, h.y);
        if (el.tagName === 'SELECT' && el.showPicker) try { el.showPicker(); } catch (e) {}
    }

    function scroll(dx, dy) {
        var h = deepAt(x, y);
        var el = h && h.el;
        while (el && el.nodeType === 1) {
            var st = getComputedStyle(el);
            if ((dy && el.scrollHeight > el.clientHeight + 2 && /(auto|scroll)/.test(st.overflowY)) ||
                (dx && el.scrollWidth > el.clientWidth + 2 && /(auto|scroll)/.test(st.overflowX))) { el.scrollBy(dx, dy); return; }
            el = el.parentElement;
        }
        var w = (h && h.doc && h.doc.defaultView) || window;
        w.scrollBy(dx, dy);
    }

    // ----- OS actions -----
    function q(id) { return document.getElementById(id); }
    function isOpen(id) { var e = q(id); return !!(e && e.classList.contains('open')); }
    function locked() { var l = q('lock-screen'); return !!(l && l.classList.contains('active')); }
    function activeWin() { var w = document.querySelectorAll('.window.active:not(.minimized)'); return w.length ? w[w.length - 1] : null; }

    // Apps that may read the controller themselves: there A/B/X/Y/LB/RB/Start/View go to the game
    // unless the cursor is showing. Home (or Start + Select) always works.
    var PASS_THROUGH = ['proxy'];
    function gameOpen() {
        var w = activeWin();
        if (!w) return false;
        var id = w.id.replace('win-', ''), c = window.STORE_CATALOG && STORE_CATALOG[id];
        return PASS_THROUGH.indexOf(id) >= 0 || !!(c && c.category === 'Games');
    }
    function goHome() {
        if (isOpen('app-drawer')) toggleAppDrawer();
        if (isOpen('start-menu')) toggleStartMenu();
        document.querySelectorAll('.window.active:not(.minimized)').forEach(function (w) { minimizeWindow(w.id.replace('win-', '')); });
    }
    function back() {
        if (isOpen('app-drawer')) { toggleAppDrawer(); return true; }
        if (isOpen('start-menu')) { toggleStartMenu(); return true; }
        var m = document.querySelector('.context-menu[style*="block"], #desktop-context-menu[style*="block"]');
        if (m) { m.style.display = 'none'; return true; }
        var w = activeWin();
        if (w) { minimizeWindow(w.id.replace('win-', '')); return true; }
        return false;
    }
    function cycle(d) {
        var wins = Array.prototype.slice.call(document.querySelectorAll('#windows-layer .window'));
        if (!wins.length) return;
        var a = activeWin(), i = a ? wins.indexOf(a) : -1;
        var n = wins[(i + d + wins.length) % wins.length];
        var id = n.id.replace('win-', '');
        if (n === a) return;
        if (n.classList.contains('minimized') || !n.classList.contains('active')) toggleApp(id);
        else { n.style.zIndex = ++highestZ; window.activeWindowId = id; }
    }

    function press(b, pad) {
        var home = window.nebulaConsoleHome, onHome = home && home.visible();
        var free = cursorOn() || !gameOpen(); // safe to act without stealing a game's input
        switch (b) {
            case 0: // A
                if (locked()) { if (cursorOn()) click(); else if (window.unlockSystem) unlockSystem(); }
                else if (cursorOn()) click();
                else if (onHome) home.open();
                break;
            case 1: if (free) back(); break; // B
            case 2: if (free) toggleStartMenu(); break; // X
            case 3: if (free) toggleAppDrawer(); break; // Y
            case 4: if (free && !locked()) cycle(-1); break; // LB
            case 5: if (free && !locked()) cycle(1); break; // RB
            case 8: if (pad.buttons[9] && pad.buttons[9].pressed) goHome(); else if (free) toggleAppDrawer(); break;
            case 9: if (pad.buttons[8] && pad.buttons[8].pressed) goHome(); else if (free && !locked()) toggleStartMenu(); break;
            case 16: if (!locked()) goHome(); break;
            case 12: case 14: if (onHome) { if (cur) cur.classList.remove('on'); home.move(-1); } break;
            case 13: case 15: if (onHome) { if (cur) cur.classList.remove('on'); home.move(1); } break;
        }
    }

    function loop() {
        if (!connected) { running = false; return; }
        requestAnimationFrame(loop);
        if (!enabled() || document.hidden) return;
        var pads = navigator.getGamepads ? navigator.getGamepads() : [];
        var now = performance.now();
        for (var p = 0; p < pads.length; p++) {
            var pad = pads[p];
            if (!pad) continue;
            var ax = pad.axes, lx = ax[0] || 0, ly = ax[1] || 0, rx = ax[2] || 0, ry = ax[3] || 0;
            if (Math.abs(lx) > DEAD || Math.abs(ly) > DEAD) {
                var m = Math.hypot(lx, ly), k = speed() * Math.pow((m - DEAD) / (1 - DEAD), 1.6) / m;
                x = Math.max(0, Math.min(innerWidth - 2, x + lx * k));
                y = Math.max(0, Math.min(innerHeight - 2, y + ly * k));
                showCursor();
                hover();
            }
            if (Math.abs(rx) > DEAD || Math.abs(ry) > DEAD) {
                scroll(Math.abs(rx) > DEAD ? rx * 22 : 0, Math.abs(ry) > DEAD ? ry * 22 : 0);
                if (cursorOn()) lastMove = now;
            }
            var was = prev[p] || [];
            for (var b = 0; b < pad.buttons.length; b++) {
                var on = pad.buttons[b].pressed;
                var key = p + ':' + b;
                if (on && !was[b]) { press(b, pad); repeatAt[key] = now + 420; }
                else if (on && b >= 12 && b <= 15 && now > repeatAt[key]) { press(b, pad); repeatAt[key] = now + 130; }
            }
            prev[p] = pad.buttons.map(function (bt) { return bt.pressed; });
        }
        if (cursorOn() && now - lastMove > HIDE_MS) cur.classList.remove('on');
    }

    function start() {
        if (running) return;
        running = true;
        requestAnimationFrame(loop);
    }

    window.addEventListener('gamepadconnected', function (e) {
        connected++;
        start();
        if (enabled() && window.showNotification) showNotification('Controller connected',
            (e.gamepad && e.gamepad.id ? e.gamepad.id.replace(/\s*\(.*$/, '').slice(0, 40) + '<br>' : '') +
            'Left stick: cursor &middot; A: click &middot; B: back &middot; Home: home screen', {icon: 'fa-gamepad', app: 'Controller'});
    });
    window.addEventListener('gamepaddisconnected', function () {
        connected = Math.max(0, connected - 1);
        if (!connected && cur) cur.classList.remove('on');
        if (enabled() && window.showNotification) showNotification('Controller disconnected', 'Plug it back in or turn it on to keep playing.', {icon: 'fa-gamepad', app: 'Controller'});
    });
    // A pad that was already plugged in before the page loaded shows up after its first button press.
    try { var ps = navigator.getGamepads ? navigator.getGamepads() : []; for (var i = 0; i < ps.length; i++) if (ps[i]) connected++; if (connected) start(); } catch (e) {}
    addEventListener('resize', function () { x = Math.min(x, innerWidth - 2); y = Math.min(y, innerHeight - 2); });
    // A real mouse move hides the controller cursor.
    addEventListener('mousemove', function (e) { if (cursorOn() && e.isTrusted && performance.now() - lastMove > 200) cur.classList.remove('on'); });

    window.nebulaGamepad = {press: press, cursor: function () { return {x: x, y: y, on: cursorOn()}; }};
})();
