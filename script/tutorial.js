// First-time tutorial: a short guided tour after the first unlock.
// "Skip tutorial" (or Esc) ends it at any step. It can be replayed from the taskbar's hidden icons (^).
(function () {
    var DONE_KEY = 'nebula_tutorial_done';

    function el(sel) { return typeof sel === 'function' ? sel() : document.querySelector(sel); }
    function storeIcon() { return document.querySelector('#dock-container .dock-item[data-id="store"]'); }
    function dockItem(n) { return document.querySelectorAll('#dock-container > .dock-item')[n]; }

    // Each step: target (element to light up, or none for the middle of the screen), title, text.
    var STEPS = [
        { title: 'Welcome to Nebula OS', text: 'This quick tour shows you around. It takes under a minute, or you can skip it any time.' },
        { target: '#dock-container', title: 'The taskbar', text: 'Your apps live down here. Click an icon to open it, click again to hide it. Open apps get a line under them.' },
        { target: function () { return dockItem(0); }, title: 'Start menu', text: 'The Windows button opens the Start menu with your pinned apps.' },
        { target: function () { return dockItem(1); }, title: 'All apps', text: 'This button shows every app you have downloaded.' },
        { target: storeIcon, title: 'Nebula Store', text: 'Apps and games start undownloaded. Get them here: press GET, then choose Taskbar, Desktop or Both when the download finishes.' },
        { target: '#desktop-area', pad: -80, title: 'Your desktop', text: 'Desktop icons line up in rows and columns. Drag them to move them, and double-click to open. Right-click the desktop for Backgrounds.' },
        { target: '.tb-tray', title: 'System tray', text: 'Hidden icons, language, Wi-Fi, volume, brightness and the calendar. Click any of them to open its panel.' },
        { title: "You're all set!", text: 'Try Nebula Movies, Nebula Music and the Proxy from the Store. To see this tour again, click ^ on the taskbar and pick Tutorial.' }
    ];

    var i = 0, root = null, hole = null, box = null;

    function build() {
        root = document.createElement('div');
        root.id = 'tut';
        root.innerHTML =
            '<div class="tut-hole"></div>' +
            '<div class="tut-box" role="dialog" aria-live="polite">' +
            '<div class="tut-step"></div><h3></h3><p></p>' +
            '<div class="tut-row"><button class="tut-skip">Skip tutorial</button>' +
            '<span class="tut-sp"></span><button class="tut-back">Back</button><button class="tut-next">Next</button></div></div>';
        document.body.appendChild(root);
        hole = root.querySelector('.tut-hole');
        box = root.querySelector('.tut-box');
        root.querySelector('.tut-skip').onclick = finish;
        root.querySelector('.tut-back').onclick = function () { if (i > 0) show(i - 1); };
        root.querySelector('.tut-next').onclick = function () { i < STEPS.length - 1 ? show(i + 1) : finish(); };
        document.addEventListener('keydown', keys, true);
        window.addEventListener('resize', place);
    }

    function keys(e) {
        if (!root) return;
        if (e.key === 'Escape') { e.preventDefault(); finish(); }
        else if (e.key === 'ArrowRight' || e.key === 'Enter') { e.preventDefault(); root.querySelector('.tut-next').click(); }
        else if (e.key === 'ArrowLeft') { e.preventDefault(); root.querySelector('.tut-back').click(); }
    }

    function show(n) {
        i = n;
        var s = STEPS[i];
        root.querySelector('.tut-step').textContent = 'Step ' + (i + 1) + ' of ' + STEPS.length;
        root.querySelector('h3').textContent = s.title;
        root.querySelector('p').textContent = s.text;
        root.querySelector('.tut-back').style.visibility = i ? 'visible' : 'hidden';
        root.querySelector('.tut-next').textContent = i === STEPS.length - 1 ? 'Finish' : 'Next';
        root.querySelector('.tut-skip').style.visibility = i === STEPS.length - 1 ? 'hidden' : 'visible';
        // Keep the taskbar up while the tour points at it.
        var dock = document.getElementById('dock-container');
        if (dock) dock.classList.remove('dock-hidden');
        place();
    }

    function place() {
        if (!root) return;
        var s = STEPS[i], t = s.target && el(s.target);
        var r = t && t.getBoundingClientRect();
        if (r && r.width) {
            var pad = s.pad != null ? s.pad : 6;
            var x = Math.max(4, r.left - pad), y = Math.max(4, r.top - pad);
            var w = Math.min(window.innerWidth - 8, r.right + pad) - x, h = Math.min(window.innerHeight - 4, r.bottom + pad) - y;
            hole.style.cssText = 'left:' + x + 'px;top:' + y + 'px;width:' + w + 'px;height:' + h + 'px;';
            // Box above the target if it is low on the screen, otherwise below it.
            var bw = box.offsetWidth, bh = box.offsetHeight;
            var bx = Math.min(window.innerWidth - bw - 12, Math.max(12, r.left + r.width / 2 - bw / 2));
            var by = (y + h / 2 > window.innerHeight / 2) ? y - bh - 16 : y + h + 16;
            if (h > window.innerHeight * 0.5) { by = window.innerHeight / 2 - bh / 2; }
            box.style.left = bx + 'px';
            box.style.top = Math.max(12, Math.min(window.innerHeight - bh - 12, by)) + 'px';
        } else {
            hole.style.cssText = 'left:50%;top:50%;width:0;height:0;';
            box.style.left = (window.innerWidth - box.offsetWidth) / 2 + 'px';
            box.style.top = (window.innerHeight - box.offsetHeight) / 2 + 'px';
        }
    }

    function finish() {
        localStorage.setItem(DONE_KEY, '1');
        if (!root) return;
        document.removeEventListener('keydown', keys, true);
        window.removeEventListener('resize', place);
        root.classList.add('out');
        var r = root; root = null;
        setTimeout(function () { r.remove(); }, 250);
    }

    window.startTutorial = function () {
        if (root) return;
        build();
        show(0);
    };

    // Start once, the first time the desktop is unlocked.
    var realUnlock = window.unlockSystem;
    if (typeof realUnlock === 'function') {
        window.unlockSystem = function () {
            realUnlock.apply(this, arguments);
            // Only when the desktop really opened (it stays locked while sign-in is still loading).
            if (!localStorage.getItem(DONE_KEY) && window.NebulaAccounts) setTimeout(window.startTutorial, 1200);
        };
    }
})();
