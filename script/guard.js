// Keeps people out of the browser's dev tools (Inspect).
// 1. Right-click "Inspect" and the dev tools shortcuts are blocked in Nebula and every app window.
// 2. If dev tools get opened anyway, they stop on NO_NO() below (the "NO NO" spot) over and over,
//    the console shows NO NO, and Nebula is covered with a NO NO screen until the page is reloaded.
(function () {
    if (window.__nebGuard) return;
    window.__nebGuard = true;

    // ---------- Block the shortcuts and the right-click menu ----------
    function blockKeys(e) {
        var k = (e.key || '').toUpperCase(), c = e.ctrlKey || e.metaKey;
        if (k === 'F12' ||
            (c && e.shiftKey && (k === 'I' || k === 'J' || k === 'C' || k === 'K' || k === 'E' || k === 'M')) ||
            (e.metaKey && e.altKey && (k === 'I' || k === 'J' || k === 'C' || k === 'U')) ||
            (c && !e.shiftKey && (k === 'U' || k === 'S'))) {
            e.preventDefault();
            e.stopPropagation();
            return false;
        }
    }
    function blockMenu(e) { e.preventDefault(); }   // Nebula's own menus still open (they don't need the browser menu)
    function guardWindow(w) {
        if (w.__nebGuardHooked) return;
        w.__nebGuardHooked = true;
        w.addEventListener('keydown', blockKeys, true);
        w.addEventListener('contextmenu', blockMenu, true);
    }
    function eachWindow(w, fn, depth) {
        try { if (!w.document) return; fn(w); } catch (e) { return; }
        if ((depth || 0) > 6) return;
        try { for (var i = 0; i < w.frames.length; i++) eachWindow(w.frames[i], fn, (depth || 0) + 1); } catch (e) {}
    }
    function guardAll() {
        var root = window;
        try { if (window.top.document) root = window.top; } catch (e) {}
        eachWindow(root, guardWindow);
    }
    guardAll();
    setInterval(guardAll, 1000);   // app windows open later

    // ---------- The NO NO spot ----------
    function NO_NO() {
        // ███╗   ██╗ ██████╗     ███╗   ██╗ ██████╗
        // ████╗  ██║██╔═══██╗    ████╗  ██║██╔═══██╗
        // ██╔██╗ ██║██║   ██║    ██╔██╗ ██║██║   ██║
        // ██║╚██╗██║██║   ██║    ██║╚██╗██║██║   ██║
        // ██║ ╚████║╚██████╔╝    ██║ ╚████║╚██████╔╝
        // ╚═╝  ╚═══╝ ╚═════╝     ╚═╝  ╚═══╝ ╚═════╝
        debugger; // NO NO. Dev tools are not allowed in Nebula-OS. NO NO NO NO NO NO
    }

    var tripped = false;
    function trip() {
        if (tripped) return;
        tripped = true;
        try { console.clear(); } catch (e) {}
        console.log('%cNO NO', 'font: 900 120px/1 Impact, Arial Black, sans-serif; color: #ff2d55; text-shadow: 4px 4px 0 #000;');
        console.log('%cDev tools are not allowed in Nebula-OS.', 'font: 700 18px sans-serif; color: #ff2d55;');
        var o = document.createElement('div');
        o.id = 'nono';
        o.setAttribute('style', 'position:fixed;inset:0;z-index:2147483647;background:#000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;font-family:Impact,"Arial Black",sans-serif;color:#ff2d55;user-select:none;');
        o.innerHTML = '<div style="font-size:min(28vw,260px);line-height:1;letter-spacing:4px;text-shadow:6px 6px 0 #400">NO NO</div>' +
            '<div style="font:700 18px Segoe UI,sans-serif;color:#aaa">Close dev tools and reload the page.</div>';
        document.documentElement.appendChild(o);
    }

    // While dev tools are open, NO_NO() pauses here; the pause makes the check take far longer than normal.
    setInterval(function () {
        var t = performance.now();
        NO_NO();
        if (performance.now() - t > 100) trip();
    }, 700);
})();
