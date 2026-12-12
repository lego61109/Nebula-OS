// Nebula-OS boot screen: a PowerShell-style intro that plays once when the page loads,
// then fades out to the lock screen. It can't be skipped.
// The "bypass" lines are only an animation; nothing here touches the network or any software.
(function () {
    var DURATION = 15.2;      // seconds until the boot screen starts fading out
    var FADE = 0.9;           // seconds the fade-out takes
    var LINE_H = 1.5;         // line height in em

    var root = document.createElement('div');
    root.id = 'ps-boot';
    root.setAttribute('role', 'presentation');
    root.innerHTML =
        '<div class="psb-bar">' +
            '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18"><rect x="1" y="2" width="16" height="14" rx="2" fill="#012456"></rect>' +
            '<path d="M4.5 6.5 L7.5 9 L4.5 11.5" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"></path>' +
            '<path d="M9 12 H13" stroke="#fff" stroke-width="1.6" stroke-linecap="round"></path></svg>' +
            '<span class="psb-title">Administrator: Nebula PowerShell</span>' +
            '<span class="psb-btn"><svg aria-hidden="true" width="10" height="10" viewBox="0 0 10 10"><path d="M0 5 H10" stroke="#1a1a1a"></path></svg></span>' +
            '<span class="psb-btn"><svg aria-hidden="true" width="10" height="10" viewBox="0 0 10 10"><rect x="0.5" y="0.5" width="9" height="9" fill="none" stroke="#1a1a1a"></rect></svg></span>' +
            '<span class="psb-btn psb-x"><svg aria-hidden="true" width="10" height="10" viewBox="0 0 10 10"><path d="M0 0 L10 10 M10 0 L0 10" stroke="#fff" stroke-width="1.2"></path></svg></span>' +
        '</div>' +
        '<div class="psb-term" id="ps-boot-term"></div>' +
        '<div class="psb-wins" id="ps-boot-wins"></div>';

    function mount() {
        document.body.appendChild(root);
        start();
    }

    // ---------- Fake "code" that scrolls by after the bypass succeeds ----------
    function makeDump(count) {
        var seed = 1337;
        function rnd() { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }
        function pick(a) { return a[Math.floor(rnd() * a.length)]; }
        function hex(n) { var h = ''; for (var i = 0; i < n; i++) h += '0123456789ABCDEF'.charAt(Math.floor(rnd() * 16)); return h; }
        var mods = ['gg_core', 'gg_filter', 'ext_monitor', 'policy_sync', 'chrome_hook', 'dns_guard', 'screen_cap', 'tab_watch', 'net_inspect', 'gg_agent'];
        var things = ['user-agent', 'device-id', 'dns resolver', 'policy cache', 'proxy route', 'screen stream', 'tab list', 'heartbeat'];
        var paths = ['policy', 'sync', 'ping', 'rules', 'session', 'report', 'config'];
        var G = '#c0c0c0', OK = '#16c60c', C = '#61d6d6', D = '#7f93b8', Y = '#f9f1a5';
        var out = [];
        for (var i = 0; i < count; i++) {
            var k = Math.floor(rnd() * 6), segs;
            if (k === 0) {
                var bytes = []; for (var b = 0; b < 8; b++) bytes.push(hex(2));
                var asc = ''; for (var a = 0; a < 8; a++) asc += pick(['.', '.', 'G', 'x', '$', '#', 'n', 'e', 'b', '@']);
                segs = [['0x' + hex(8) + '  ', D], [bytes.join(' ') + '  ', G], ['|' + asc + '|', D]];
            } else if (k === 1) {
                segs = [['[+] ', OK], ['Patching ' + pick(mods) + '.dll @ 0x' + hex(8) + ' ... ', G], ['done', OK]];
            } else if (k === 2) {
                segs = [['[*] ', C], ['Spoofing ' + pick(things) + ' -> ', G], [hex(4).toLowerCase() + '-' + hex(4).toLowerCase(), C]];
            } else if (k === 3) {
                segs = [['inject ', Y], ['--pid ' + (1000 + Math.floor(rnd() * 9000)) + ' --module ' + pick(mods) + ' --offset 0x' + hex(4), G]];
            } else if (k === 4) {
                segs = [['GET ', C], ['/api/v' + (1 + Math.floor(rnd() * 3)) + '/' + pick(paths) + '/' + hex(6).toLowerCase() + ' ', G], ['200 ', OK], [(3 + Math.floor(rnd() * 90)) + 'ms', D]];
            } else {
                segs = [['[-] ', '#ff6b6b'], ['Unhooking ' + pick(mods) + ' thread 0x' + hex(4) + ' ... ', G], ['ok', OK]];
            }
            out.push(segs);
        }
        return out;
    }
    var DUMP = makeDump(90);

    // ---------- What the terminal shows at time t (seconds) ----------
    function build(t) {
        var W = '#eeedf0', Y = '#f9f1a5', G = '#c0c0c0', R = '#ff6b6b', OK = '#16c60c', C = '#61d6d6';
        var lines = [];
        function seg(txt, c) { return [txt, c || W]; }
        function at(t0) { return t >= t0; }
        function prompt(cmd, args, t0, dur) {
            if (!at(t0)) return;
            var full = cmd + (args ? ' ' + args : '');
            var n = Math.min(full.length, Math.floor((t - t0) / dur * full.length));
            var typed = full.slice(0, n);
            var segs = [seg('PS C:\\Nebula> '), seg(typed.slice(0, cmd.length), Y)];
            if (typed.length > cmd.length) segs.push(seg(typed.slice(cmd.length), G));
            lines.push(segs);
        }
        function dots(label, t0, dur, result, color) {
            if (!at(t0)) return;
            var p = Math.min(1, (t - t0) / dur), d = Math.floor(p * 12);
            var segs = [seg(label), seg(' ' + '.'.repeat(d), G)];
            if (p >= 1) segs.push(seg(' ' + result, color));
            lines.push(segs);
        }
        function print(t0, segs) { if (at(t0)) lines.push(segs); }

        print(0.1, [seg('Nebula-OS PowerShell 3.0.1')]);
        print(0.1, [seg('Copyright (C) Nebula-Hub Softwares. All rights reserved.')]);
        print(0.1, [seg('')]);
        prompt('Start-Nebula', '-Boot', 0.6, 0.8);
        dots('Loading Nebula-OS kernel', 1.6, 0.8, 'OK', OK);
        print(2.5, [seg('')]);
        prompt('Invoke-Bypass', '-Target GoGuardian', 2.7, 1.2);
        print(4.1, [seg('WARNING: Bypassing GoGuardian...', Y)]);
        dots('[1/3] Using Bypass 1', 4.5, 1.0, 'FAILED', R);
        print(5.55, [seg('      Invoke-Bypass : Bypass 1 failed. Trying next method.', R)]);
        dots('[2/3] Using Bypass 2', 5.8, 1.0, 'FAILED', R);
        print(6.85, [seg('      Invoke-Bypass : Bypass 2 failed. Trying next method.', R)]);
        dots('[3/3] Using Bypass 3', 7.1, 1.0, 'SUCCESS', OK);
        print(8.25, [seg('Bypassing filters...', Y)]);
        if (at(8.35)) {
            var shown = Math.min(DUMP.length, Math.floor((t - 8.35) / 0.027));
            for (var di = 0; di < shown; di++) lines.push(DUMP[di]);
        }
        print(10.95, [seg('')]);
        print(10.95, [seg('GoGuardian bypassed.', OK)]);
        print(11.1, [seg('')]);
        prompt('Start-Desktop', '', 11.25, 0.5);
        if (at(11.95)) {
            var p = Math.min(1, (t - 11.95) / 1.7), n = Math.round(p * 40), pc = String(Math.round(p * 100));
            while (pc.length < 3) pc = ' ' + pc;
            lines.push([seg('Loading Nebula-OS  '), seg('[', G), seg('\u2588'.repeat(n), C), seg('\u2591'.repeat(40 - n), '#3a5a8c'), seg('] ', G), seg(pc + '%')]);
        }
        print(13.85, [seg('')]);
        print(13.85, [seg('Welcome to Nebula-OS.', OK)]);
        return lines;
    }

    // ---------- Fake Edge / Chrome windows that pop open and close during the code dump ----------
    // They are drawn inside the page (new-tab pages, stacked like real windows); no real windows open.
    var WINS = [];
    for (var wi0 = 0; wi0 < 9; wi0++) {
        WINS.push({ edge: wi0 % 2 === 0, i: wi0, open: 8.45 + wi0 * 0.2, close: 10.05 + (8 - wi0) * 0.09 });
    }

    function fa(name) { return '<i class="fa-solid fa-' + name + '" aria-hidden="true"></i>'; }
    function far(name) { return '<i class="fa-regular fa-' + name + '" aria-hidden="true"></i>'; }
    var CONTROLS = '<span class="psb-wc">' + fa('minus') + '</span><span class="psb-wc">' + far('square') + '</span><span class="psb-wc psb-wcx">' + fa('xmark') + '</span>';
    var FAVS = [['cube', 'Minecraft'], ['music', 'Nebula Music'], ['gamepad', 'Geometry Dash'], ['store', 'Nebula Store'], ['image', 'Wallpapers'], ['globe', 'New tab']];

    function edgeWindow() {
        var favs = '', tiles = '';
        for (var f = 0; f < FAVS.length; f++) favs += '<span class="psb-fav">' + fa(FAVS[f][0]) + FAVS[f][1] + '</span>';
        for (var k = 0; k < 5; k++) tiles += '<span class="psb-tile"><b>' + fa(FAVS[k][0]) + '</b>' + FAVS[k][1] + '</span>';
        tiles += '<span class="psb-tile"><b>' + fa('plus') + '</b>Add shortcut</span>';
        return '<div class="psb-wtop"><span class="psb-wbtn">' + fa('chevron-down') + '</span>' +
                '<span class="psb-tab">' + far('window-maximize') + '<em>New tab</em>' + fa('xmark') + '</span>' +
                '<span class="psb-wbtn psb-plus">' + fa('plus') + '</span><span class="psb-grow"></span>' + CONTROLS + '</div>' +
            '<div class="psb-tool">' + fa('arrow-left') + fa('rotate-right') +
                '<span class="psb-addr">' + fa('magnifying-glass') + '<em>Search or enter web address</em></span>' +
                fa('puzzle-piece') + far('star') + fa('download') + '<span class="psb-ava"></span>' + fa('ellipsis') +
                '<span class="psb-chat">' + fa('comment-dots') + 'Chat</span></div>' +
            '<div class="psb-favs">' + fa('table-cells-large') + '<span class="psb-sep"></span>' + favs + '</div>' +
            '<div class="psb-page psb-edgepage">' +
                '<div class="psb-weather">Nebula ' + fa('moon') + ' 51°F</div>' +
                '<div class="psb-search">' + fa('magnifying-glass') + '<em>Search the web</em></div>' +
                '<div class="psb-tiles">' + tiles + '</div></div>';
    }

    function chromeWindow() {
        var marks = '', tiles = '';
        for (var f = 0; f < FAVS.length; f++) marks += '<span class="psb-fav">' + fa(FAVS[f][0]) + FAVS[f][1] + '</span>';
        for (var k = 0; k < 5; k++) tiles += '<span class="psb-tile"><b>' + fa(FAVS[k][0]) + '</b>' + FAVS[k][1] + '</span>';
        tiles += '<span class="psb-tile"><b>' + fa('plus') + '</b>Add shortcut</span>';
        return '<div class="psb-wtop"><span class="psb-tab">' + fa('globe') + '<em>New Tab</em>' + fa('xmark') + '</span>' +
                '<span class="psb-wbtn psb-plus">' + fa('plus') + '</span><span class="psb-grow"></span>' +
                '<span class="psb-wbtn">' + fa('chevron-down') + '</span>' + CONTROLS + '</div>' +
            '<div class="psb-tool">' + fa('arrow-left') + fa('arrow-right') + fa('rotate-right') +
                '<span class="psb-addr">' + fa('magnifying-glass') + '<em>Search Google or type a URL</em>' + far('star') + '</span>' +
                fa('puzzle-piece') + '<span class="psb-ava"></span>' + fa('ellipsis-vertical') + '</div>' +
            '<div class="psb-favs">' + marks + '</div>' +
            '<div class="psb-page psb-chromepage">' +
                '<div class="psb-search">' + fa('magnifying-glass') + '<em>Search Google or type a URL</em>' + fa('microphone') + '</div>' +
                '<div class="psb-tiles">' + tiles + '</div>' +
                '<span class="psb-custom">' + fa('pen') + 'Customize Chrome</span></div>';
    }

    function buildWindows(layer) {
        var html = '';
        for (var i = 0; i < WINS.length; i++) {
            var w = WINS[i];
            html += '<div class="psb-win ' + (w.edge ? 'psb-edge' : 'psb-chrome') + '" style="left:calc(3% + ' + (i * 34) + 'px);top:calc(3% + ' + (i * 26) + 'px);z-index:' + (i + 1) + '">' +
                (w.edge ? edgeWindow() : chromeWindow()) + '</div>';
        }
        layer.innerHTML = html;
        return layer.children;
    }

    function esc(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;'); }

    function render(lines, term) {
        var lh = parseFloat(getComputedStyle(term).fontSize) * LINE_H;
        var max = Math.max(4, Math.floor((term.clientHeight - 20) / lh));
        if (lines.length > max) lines = lines.slice(lines.length - max);
        var html = '';
        for (var i = 0; i < lines.length; i++) {
            html += '<div class="psb-line">';
            for (var j = 0; j < lines[i].length; j++) html += '<span style="color:' + lines[i][j][1] + '">' + esc(lines[i][j][0]) + '</span>';
            if (i === lines.length - 1) html += '<span class="psb-cur">_</span>';
            html += '</div>';
        }
        term.innerHTML = html;
    }

    function start() {
        var term = document.getElementById('ps-boot-term');
        var winEls = buildWindows(document.getElementById('ps-boot-wins'));
        var winOn = [];
        var t0 = performance.now(), last = '', raf = 0, ending = false;

        function finish() {
            if (ending) return;
            ending = true;
            cancelAnimationFrame(raf);
            root.classList.add('psb-out');
            setTimeout(function () { if (root.parentNode) root.parentNode.removeChild(root); }, FADE * 1000 + 50);
        }

        function frame(now) {
            var t = (now - t0) / 1000;
            if (t >= DURATION) { finish(); return; }
            var lines = build(t);
            var sig = lines.length + ':' + JSON.stringify(lines[lines.length - 1] || '');
            if (sig !== last) { last = sig; render(lines, term); }
            for (var wi = 0; wi < WINS.length; wi++) {
                var on = t >= WINS[wi].open && t < WINS[wi].close;
                if (on !== winOn[wi]) { winOn[wi] = on; winEls[wi].classList.toggle('psb-on', on); }
            }
            raf = requestAnimationFrame(frame);
        }
        // Swallow clicks and keys while booting so nothing underneath reacts.
        root.addEventListener('click', function (e) { e.stopPropagation(); });
        document.addEventListener('keydown', function block(e) {
            if (ending) { document.removeEventListener('keydown', block, true); return; }
            e.preventDefault(); e.stopPropagation();
        }, true);
        raf = requestAnimationFrame(frame);
    }

    if (document.body) mount();
    else document.addEventListener('DOMContentLoaded', mount);
})();
