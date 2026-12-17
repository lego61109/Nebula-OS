import { EPISODES, CAST, PROTAGS, resolveEnding, ENDINGS, CARDS, SEASON } from './story.js';
import { World } from './world.js';
import { Audio } from './audio.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const clone = o => JSON.parse(JSON.stringify(o));
const store = {
  get(k, d) { try { const v = localStorage.getItem('saltneon_' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('saltneon_' + k, JSON.stringify(v)); } catch { } },
};
const FLAG_NAMES = { T: 'Trust', H: 'Heat', L: 'Loyalty', F: 'Freedom' };
const FLAG_COLS = { T: '#ff2e88', H: '#ff6a3d', L: '#ffd166', F: '#2ad1c9' };

const settings = Object.assign({ speed: 1, timers: 'normal', music: .6, sfx: .8, toasts: true }, store.get('settings', {}));
const meta = Object.assign({ unlocked: 0, endings: [], snaps: {} }, store.get('meta', {}));
const saveMeta = () => store.set('meta', meta);

const bd = new World($('bg'));
const au = new Audio(); au.vol.music = settings.music; au.vol.sfx = settings.sfx;

let S = null;          // live game state
let paused = false;
let keyHandler = null; // current beat's key handler
let skipType = null;

const fresh = () => ({ ep: 0, sc: 0, flags: { T: 0, H: 0, L: 0, F: 0 }, story: {}, pov: 'WADE', log: [], lastPuzzle: false });

// --------------------------------------------------------------- input
addEventListener('keydown', e => {
  if (e.repeat && e.code !== 'Space') return;
  if (e.key === 'Escape') { e.preventDefault(); if (S) togglePause(); return; }
  if (e.code === 'Space' && !(e.target instanceof HTMLButtonElement)) e.preventDefault();
  if (paused) return;
  if ((e.key === 'l' || e.key === 'L') && S && !keyHandler?.captureAll) { openLog(); return; }
  keyHandler?.(e);
});
$('menuBtn').onclick = () => togglePause();
$('logBtn').onclick = () => openLog();

// --------------------------------------------------------------- UI helpers
function screen(html, cls = '') { const s = $('screen'); s.className = cls; s.innerHTML = html; s.hidden = false; s.scrollTop = 0; return s; }
function hideScreen() { $('screen').hidden = true; $('screen').innerHTML = ''; }
function setHud(on) { $('hud').hidden = !on; document.body.classList.toggle('playing', on); }
function clearStage() { $('loc').className = ''; $('dialog').hidden = true; $('choices').hidden = true; $('qte').hidden = true; $('puzzle').hidden = true; }

function toast(html, col = '#fff') {
  if (!settings.toasts) return;
  const t = document.createElement('div'); t.className = 'toast'; t.style.setProperty('--c', col); t.innerHTML = html;
  $('toasts').appendChild(t); au.sfxPlay('toast');
  setTimeout(() => t.classList.add('out'), 3200); setTimeout(() => t.remove(), 3800);
}

function other() { return S.pov === 'WADE' ? 'Marisol' : 'Wade'; }
function applyFx(fx = {}, mult = 1, note) {
  const msgs = [];
  for (const k in fx) {
    const d = fx[k] * mult; if (!d) continue;
    S.flags[k] = Math.max(-10, Math.min(10, S.flags[k] + d));
    const up = d > 0;
    const m = { T: up ? `${other()} will remember that.` : `${other()} didn't like that.`, H: up ? 'The heat is rising.' : 'The heat cooled off.', L: up ? 'Your people noticed.' : 'Loyalty strained.', F: up ? 'Marisol feels freer.' : 'Marisol feels the walls close in.' }[k];
    msgs.push(`<b style="color:${FLAG_COLS[k]}">${FLAG_NAMES[k]} ${up ? '▲' : '▼'}${Math.abs(d) > 1 ? '▲'.repeat(0) + '×' + Math.abs(d) : ''}</b> ${esc(m)}`);
  }
  if (note) msgs.unshift(esc(note));
  if (msgs.length) toast(msgs.join('<br>'));
}

// --------------------------------------------------------------- portraits / dialog
const REMOTE = /^\((radio|phone|text|earpiece)\)\s*/i;
function showSpeaker(who, text) { bd.focus(who, REMOTE.test(text)); }
function castOf(beats, out = new Set()) {
  for (const b of beats) {
    if (b.t === 'say' && !REMOTE.test(b.text)) out.add(b.who);
    if (b.t === 'choice') b.opts.forEach(o => castOf(o.beats, out));
    if (b.t === 'if') { castOf(b.then, out); castOf(b.els, out); }
    if (b.t === 'qte') { castOf(b.ok || [], out); castOf(b.fail || [], out); }
  }
  return out;
}

async function typeLine(name, text, col, italic) {
  const d = $('dialog'), tx = $('text'), nm = $('name');
  d.hidden = false; d.classList.toggle('nar', !!italic);
  nm.textContent = name || ''; nm.hidden = !name; nm.style.setProperty('--c', col || '#fff');
  tx.textContent = ''; $('adv').hidden = true;
  const chars = [...text]; let i = 0, done = false;
  const speed = 22 / settings.speed;
  await new Promise(res => {
    skipType = () => { done = true; };
    const step = () => {
      if (paused) return setTimeout(step, 50);
      if (done) { tx.textContent = text; return res(); }
      tx.textContent += chars[i++]; if (i % 3 === 0) au.sfxPlay('type');
      if (i >= chars.length) return res();
      const ch = chars[i - 1]; setTimeout(step, /[.!?…—]/.test(ch) ? speed * 9 : /[,;:]/.test(ch) ? speed * 4 : speed);
    };
    step();
  });
  skipType = null; $('adv').hidden = false;
}
function waitAdvance() {
  return new Promise(res => {
    const go = () => { keyHandler = null; $('stage').onclick = null; au.sfxPlay('blip'); res(); };
    keyHandler = e => { if (['Space', 'Enter', 'ArrowRight'].includes(e.code)) { e.preventDefault(); go(); } };
    $('stage').onclick = e => { if (e.target.closest('button')) return; go(); };
  });
}
async function line(name, text, col, italic) {
  // first tap/key finishes typing; second advances
  const finish = e => { if (!e || ['Space', 'Enter', 'ArrowRight'].includes(e.code)) { e?.preventDefault(); skipType?.(); } };
  keyHandler = finish; $('stage').onclick = e => { if (!e.target.closest('button')) finish(); };
  await typeLine(name, text, col, italic);
  S.hist.push({ n: name, t: text });
  await sleep(60);
  await waitAdvance();
}

// --------------------------------------------------------------- timers
function timerBar(el, secs) {
  // returns promise resolving true on timeout; obj.stop() to cancel
  let stop = false, last = performance.now(), left = secs * 1000, ticked = 0;
  const p = new Promise(res => {
    const f = now => {
      if (stop) return res(false);
      const dt = now - last; last = now; if (!paused) left -= dt;
      el.style.transform = `scaleX(${Math.max(0, left / (secs * 1000))})`;
      el.classList.toggle('urgent', left < 2000);
      if (left < 2000 && Math.floor(left / 500) !== ticked) { ticked = Math.floor(left / 500); au.sfxPlay('tick'); }
      if (left <= 0) return res(true);
      requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  });
  p.stop = () => { stop = true; };
  return p;
}
const tScale = () => settings.timers === 'relaxed' ? 1.75 : settings.timers === 'story' ? 3 : 1;

// --------------------------------------------------------------- beats
async function run(beats) { for (const b of beats) await beat(b); }
async function beat(b) {
  if (b.t !== 'say') bd.talk(null);
  switch (b.t) {
    case 'say': { const c = CAST[b.who]; showSpeaker(b.who, b.text); const m = b.text.match(REMOTE); bd.talk(m ? null : b.who); const r = await line(m ? `${c.name} · ${m[1]}` : c.name, b.text.replace(REMOTE, ''), c.col); bd.talk(null); return r; }
    case 'nar': bd.wide(); return line('', b.text, null, true);
    case 'choice': return choice(b);
    case 'qte': return qte(b);
    case 'puzzle': return puzzle(b);
    case 'if': return run(b.cond(S) ? b.then : b.els);
    case 'fx': applyFx(b.fx, 1, b.note); return sleep(200);
    case 'set': S.story[b.flag] = b.val; return;
    case 'pov': S.pov = b.who; return;
  }
}

async function choice(b) {
  const opts = b.opts.filter(o => !o.cond || o.cond(S));
  const box = $('choices'), list = $('opts');
  const last = S.hist[S.hist.length - 1];
  $('dialog').hidden = true; box.hidden = false; box.classList.toggle('big', !!b.big);
  $('cprompt').innerHTML = last ? `${last.n ? `<b>${esc(last.n)}</b> ` : ''}${esc(last.t)}` : '';
  list.innerHTML = opts.map((o, i) => `<button class="opt" data-i="${i}"><kbd>${i + 1}</kbd><span>${esc(o.text)}</span></button>`).join('') ;
  $('adv').hidden = true; au.duck(true); if (b.big) { au.sfxPlay('heart'); bd.closeUp(S.pov); }
  const useTimer = settings.timers !== 'off';
  const bar = $('timer').firstElementChild; $('timer').hidden = !useTimer;
  const timer = useTimer ? timerBar(bar, b.time * tScale()) : new Promise(() => { });
  const picked = await new Promise(res => {
    list.querySelectorAll('.opt').forEach(btn => btn.onclick = e => { e.stopPropagation(); res(+btn.dataset.i); });
    keyHandler = e => { const n = parseInt(e.key); if (n >= 1 && n <= opts.length) res(n - 1); };
    timer.then?.(t => { if (t) res(-1); });
  });
  timer.stop?.(); keyHandler = null; au.duck(false);
  let o = picked >= 0 ? opts[picked] : (b.silence ? opts.find(x => x.set === b.silence) : null);
  list.querySelectorAll('.opt').forEach((btn, i) => btn.classList.add(o && opts[i] === o ? 'chosen' : 'gone'));
  au.sfxPlay('select'); await sleep(550); box.hidden = true;
  if (!o) { S.log.push({ ep: S.ep, text: '(You said nothing.)' }); await line('', '…', null, true); return; }
  S.log.push({ ep: S.ep, text: o.text, big: !!b.big });
  if (o.set) S.story[o.set] = true;
  applyFx(o.fx, b.big ? 2 : 1, o.note);
  await run(o.beats);
}

async function qte(b) {
  const box = $('qte'); box.hidden = false; $('dialog').hidden = true;
  const keys = b.mash ? [b.mash] : b.keys;
  const label = k => k === 'SPACE' ? 'SPACE' : k;
  const code = k => k === 'SPACE' ? 'Space' : 'Key' + k;
  box.innerHTML = `<div class="qp">${esc(b.prompt)}</div><div class="qkeys">${keys.map((k, i) => `<button class="qk${i === 0 ? ' cur' : ''}" data-i="${i}">${label(k)}</button>`).join('')}</div>${b.mash ? '<div class="mash"><i></i></div><div class="qh">Mash it!</div>' : ''}<div class="qt"><i></i></div>`;
  au.duck(true); au.sfxPlay('whoosh'); bd.hit(.4); bd.qte(true);
  const timer = timerBar(box.querySelector('.qt i'), b.time * tScale());
  let idx = 0, count = 0;
  const ok = await new Promise(res => {
    const press = k => {
      if (b.mash) { count++; box.querySelector('.mash i').style.width = Math.min(100, count / b.count * 100) + '%'; const btn = box.querySelector('.qk'); btn.classList.remove('pop'); void btn.offsetWidth; btn.classList.add('pop'); au.sfxPlay('blip'); if (count >= b.count) res(true); return; }
      if (k === keys[idx]) { const btns = box.querySelectorAll('.qk'); btns[idx].classList.replace('cur', 'done'); idx++; au.sfxPlay('blip'); if (idx >= keys.length) res(true); else btns[idx].classList.add('cur'); }
      else res(false);
    };
    keyHandler = e => { e.preventDefault(); const k = e.code === 'Space' ? 'SPACE' : e.code.startsWith('Key') ? e.code.slice(3) : null; if (k) press(k); };
    keyHandler.captureAll = true;
    box.querySelectorAll('.qk').forEach(btn => btn.onpointerdown = e => { e.preventDefault(); e.stopPropagation(); press(b.mash ? b.mash : keys[+btn.dataset.i] === keys[idx] ? keys[idx] : '?'); });
    timer.then(t => { if (t) res(false); });
  });
  timer.stop(); keyHandler = null; au.duck(false); bd.qte(false);
  box.classList.add(ok ? 'win' : 'lose'); au.sfxPlay(ok ? 'hit' : 'fail'); bd.hit(ok ? .5 : 1.2);
  box.insertAdjacentHTML('beforeend', `<div class="qr">${ok ? 'SUCCESS' : 'FAILED'}</div>`);
  await sleep(800); box.hidden = true; box.className = '';
  if (!ok) applyFx({ H: 1 });
  await run(ok ? b.ok : b.fail);
}

// --------------------------------------------------------------- puzzles
async function puzzle(b) {
  const box = $('puzzle'); box.hidden = false; $('dialog').hidden = true;
  const card = box.querySelector('.pcard');
  card.querySelector('h2').textContent = b.title; card.querySelector('.hint').textContent = b.hint || '';
  const pz = $('pz'), done = $('pzDone'), reset = $('pzReset'), msg = $('pzMsg');
  msg.textContent = ''; reset.hidden = true; done.disabled = true;
  let attempts = 0;
  const skill = ['match', 'order', 'find'].includes(b.kind);
  const result = await new Promise(res => {
    const fin = v => res(v);
    if (b.kind === 'match') {
      let sel = null; const pairs = Array(b.left.length).fill(-1);
      const draw = () => {
        pz.innerHTML = `<div class="mcols"><div>${b.left.map((l, i) => `<button class="pi L${sel === i ? ' sel' : ''}${pairs[i] >= 0 ? ' paired' : ''}" data-i="${i}">${pairs[i] >= 0 ? `<em>${i + 1}</em>` : ''}${esc(l)}</button>`).join('')}</div><div>${b.right.map((r, j) => { const li = pairs.indexOf(j); return `<button class="pi R${li >= 0 ? ' paired' : ''}" data-j="${j}">${li >= 0 ? `<em>${li + 1}</em>` : ''}${esc(r)}</button>`; }).join('')}</div></div>`;
        pz.querySelectorAll('.L').forEach(e => e.onclick = () => { sel = +e.dataset.i; au.sfxPlay('blip'); draw(); });
        pz.querySelectorAll('.R').forEach(e => e.onclick = () => { if (sel == null) return; const j = +e.dataset.j; const prev = pairs.indexOf(j); if (prev >= 0) pairs[prev] = -1; pairs[sel] = j; sel = pairs.indexOf(-1) >= 0 ? pairs.indexOf(-1) : null; au.sfxPlay('blip'); draw(); });
        done.disabled = pairs.includes(-1);
      };
      done.onclick = () => { attempts++; const ok = pairs.every((p, i) => p === b.answer[i]); if (ok || attempts >= 2) fin(ok); else { msg.textContent = 'Not quite. One more try.'; au.sfxPlay('fail'); pairs.fill(-1); sel = 0; draw(); } };
      sel = 0; draw();
    } else if (b.kind === 'order') {
      const seq = [];
      const draw = () => {
        pz.innerHTML = `<div class="ogrid">${b.items.map((it, i) => `<button class="pi${seq.includes(i) ? ' paired' : ''}" data-i="${i}">${seq.includes(i) ? `<em>${seq.indexOf(i) + 1}</em>` : ''}${esc(it)}</button>`).join('')}</div>`;
        pz.querySelectorAll('.pi').forEach(e => e.onclick = () => { const i = +e.dataset.i; if (seq.includes(i)) return; seq.push(i); au.sfxPlay('blip'); draw(); });
        done.disabled = seq.length < b.answer.length; reset.hidden = !seq.length;
      };
      reset.onclick = () => { seq.length = 0; draw(); };
      done.onclick = () => { attempts++; const ok = b.answer.every((a, i) => seq[i] === a); if (ok || attempts >= 2) fin(ok); else { msg.textContent = 'That route gets you seen. One more try.'; au.sfxPlay('fail'); seq.length = 0; draw(); } };
      draw();
    } else if (b.kind === 'find') {
      const on = new Set(); const need = b.need.length;
      const draw = () => {
        pz.innerHTML = `<div class="fgrid${b.items[0].length < 6 ? ' cards' : ''}">${b.items.map((it, i) => `<button class="pi${on.has(i) ? ' sel' : ''}" data-i="${i}">${esc(it)}</button>`).join('')}</div><p class="cnt">${on.size} / ${need} selected</p>`;
        pz.querySelectorAll('.pi').forEach(e => e.onclick = () => { const i = +e.dataset.i; on.has(i) ? on.delete(i) : on.size < need && on.add(i); au.sfxPlay('blip'); draw(); });
        done.disabled = on.size !== need;
      };
      done.onclick = () => { attempts++; const ok = b.need.every(i => on.has(i)); if (ok || attempts >= 2) fin(ok); else { msg.textContent = 'Look closer. One more try.'; au.sfxPlay('fail'); on.clear(); draw(); } };
      draw();
    } else if (b.kind === 'pick') {
      const items = b.items.filter(it => !it.cond || it.cond(S)); const on = new Set(); const min = b.min ?? Math.min(b.n, items.length);
      const draw = () => {
        pz.innerHTML = `<div class="pgrid">${items.map((it, i) => `<button class="pc${on.has(i) ? ' sel' : ''}" data-i="${i}"><b>${esc(it.label)}</b><span>${esc(it.desc || '')}</span></button>`).join('')}</div><p class="cnt">${on.size} / ${Math.min(b.n, items.length)}</p>`;
        pz.querySelectorAll('.pc').forEach(e => e.onclick = () => { const i = +e.dataset.i; if (on.has(i)) on.delete(i); else { if (b.n === 1) on.clear(); if (on.size < b.n) on.add(i); } au.sfxPlay('blip'); draw(); });
        done.disabled = on.size < min;
      };
      done.onclick = () => fin([...on].map(i => items[i]));
      draw();
    } else if (b.kind === 'alloc') {
      const v = b.buckets.map(() => 0);
      const draw = () => {
        const left = b.total - v.reduce((a, c) => a + c, 0);
        pz.innerHTML = `<p class="money">$${left.toLocaleString()} left</p>${b.buckets.map((n, i) => `<div class="arow"><span>${esc(n)}</span><button class="st" data-i="${i}" data-d="-1">−</button><b>$${v[i].toLocaleString()}</b><button class="st" data-i="${i}" data-d="1">+</button></div>`).join('')}`;
        pz.querySelectorAll('.st').forEach(e => e.onclick = () => { const i = +e.dataset.i, d = +e.dataset.d * b.step; if (v[i] + d < 0 || (d > 0 && left < d)) return; v[i] += d; au.sfxPlay('blip'); draw(); });
        done.disabled = false;
      };
      done.onclick = () => fin(v); draw();
    }
  });
  box.hidden = true;
  if (skill) {
    S.lastPuzzle = result; au.sfxPlay(result ? 'hit' : 'fail');
    applyFx(result ? (b.win || { H: -1 }) : (b.lose || { H: 1 }), 1, result ? 'Solved.' : 'You got it wrong.');
    S.log.push({ ep: S.ep, text: `${b.title}: ${result ? 'solved' : 'failed'}` });
  } else if (b.kind === 'pick') {
    for (const it of result) { if (it.set) S.story[it.set] = true; }
    const fx = {}; for (const it of result) for (const k in it.fx || {}) fx[k] = (fx[k] || 0) + it.fx[k];
    let note = result.length ? `${b.title}: ${result.map(i => i.label).join(', ')}` : `${b.title}: nothing`;
    S.log.push({ ep: S.ep, text: note });
    if (b.after) { const r = b.after(S); for (const k in r.fx || {}) fx[k] = (fx[k] || 0) + r.fx[k]; (r.set || []).forEach(f => S.story[f] = true); applyFx(fx, 1); for (const tx of r.text || []) await line('', tx, null, true); }
    else applyFx(fx, 1);
  } else if (b.kind === 'alloc') {
    const r = b.resolve(result); r.set.forEach(f => S.story[f] = true); applyFx(r.fx, 1);
    S.log.push({ ep: S.ep, text: `${b.title}: ${b.buckets.map((n, i) => `${n} $${result[i]}`).join(', ')}` });
    for (const tx of r.text) await line('', tx, null, true);
  }
}

// --------------------------------------------------------------- flow
function checkpoint() { const c = clone({ ...S, hist: [] }); store.set('save', c); }

async function playFrom(state) {
  S = state; S.hist = S.hist || [];
  hideScreen(); setHud(true);
  while (S.ep < EPISODES.length) {
    const ep = EPISODES[S.ep];
    if (S.sc === 0) {
      meta.snaps[S.ep] = clone({ ...S, hist: [] }); meta.unlocked = Math.max(meta.unlocked, S.ep); saveMeta();
      await episodeCard(S.ep);
    }
    while (S.sc < ep.scenes.length) {
      checkpoint();
      const sc = ep.scenes[S.sc];
      S.pov = sc.pov || S.pov; clearStage();
      bd.setScene(sc.bg, [S.pov, ...castOf(sc.beats)], S.pov); au.setMood(sc.mood); au.sfxPlay('whoosh');
      await showLoc(sc.loc);
      await run(sc.beats);
      S.sc++;
      await fadeOut();
    }
    clearStage();
    if (S.ep < EPISODES.length - 1) await episodeEnd(S.ep);
    S.ep++; S.sc = 0;
  }
  store.set('save', null);
  await ending();
}

async function showLoc(text) {
  const l = $('loc'); l.innerHTML = `<span>${esc(text)}</span>`; l.className = 'show';
  await sleep(1400); l.className = 'show small';
}
async function fadeOut() { $('fade').classList.add('on'); await sleep(450); clearStage(); $('fade').classList.remove('on'); }

function flagBars(f) {
  return `<div class="flags">${Object.keys(FLAG_NAMES).map(k => `<div class="fb"><span>${FLAG_NAMES[k]}</span><div class="track"><i style="left:${50 + Math.min(0, f[k]) * 5}%;width:${Math.abs(f[k]) * 5}%;background:${FLAG_COLS[k]}"></i><u></u></div><b>${f[k] > 0 ? '+' : ''}${f[k]}</b></div>`).join('')}</div>`;
}

function episodeCard(i) {
  const ep = EPISODES[i]; setHud(false); clearStage(); bd.set(ep.scenes[0].bg); au.setMood(i === 0 ? 'title' : 'drive');
  return new Promise(res => {
    const s = screen(`<div class="epcard"><p class="kick">${SEASON.name} · ${SEASON.season}</p><p class="epn">Episode ${i}</p><h1>${esc(ep.title)}</h1>
      <div class="recap"><p class="lbl">${i === 0 ? 'Gulf Verde' : 'Previously'}</p>${ep.recap.map(r => `<p>${esc(r)}</p>`).join('')}</div>
      <button class="big" id="epGo">Begin</button><p class="tiny">This story adapts to the choices you make.</p></div>`, 'dim');
    const go = () => { keyHandler = null; au.sfxPlay('select'); hideScreen(); setHud(true); res(); };
    $('epGo').onclick = go; $('epGo').focus();
    keyHandler = e => { if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); go(); } };
  });
}

function episodeEnd(i) {
  const ep = EPISODES[i]; setHud(false); au.setMood('sad');
  const picks = S.log.filter(l => l.ep === i);
  return new Promise(res => {
    screen(`<div class="epend"><p class="epn">Episode ${i} complete</p><h1>${esc(ep.title)}</h1>
      <div class="cols"><div><h3>What you did</h3><ol class="picks">${picks.map(p => `<li class="${p.big ? 'bigp' : ''}">${esc(p.text)}</li>`).join('')}</ol></div>
      <div><h3>Where you stand</h3>${flagBars(S.flags)}<h3>Next time</h3><div class="preview">${ep.preview.map(p => `<p>${esc(p)}</p>`).join('')}</div></div></div>
      <div class="row"><button class="big" id="nextEp">Episode ${i + 1}</button><button id="toMenu">Save &amp; quit</button></div></div>`, 'dim');
    $('nextEp').onclick = () => { au.sfxPlay('select'); res(); };
    $('toMenu').onclick = () => { S.ep = i + 1; S.sc = 0; checkpoint(); location.reload(); };
    keyHandler = null;
  });
}

async function ending() {
  const id = resolveEnding(S), e = ENDINGS[id];
  if (!meta.endings.includes(id)) meta.endings.push(id); saveMeta();
  setHud(false); bd.set(e.bg); au.setMood(e.mood); clearStage(); keyHandler = null;
  await sleep(600);
  const lines = e.lines(S);
  const cards = CARDS.map(f => f(S));
  const all = ['road', 'cage', 'burn', 'split'];
  const hints = { road: 'High Trust, high Freedom, low Heat.', cage: 'High Loyalty with high Heat.', burn: 'High Heat with low Trust.', split: 'High Freedom with low Trust.' };
  screen(`<div class="ending"><p class="kick">Ending ${all.indexOf(id) + 1} of 4</p><h1 class="etitle">${esc(e.title)}</h1>
    <div class="elines">${lines.map((l, i) => `<p style="animation-delay:${.6 + i * 1.6}s">${esc(l)}</p>`).join('')}</div>
    <div class="ecards" style="animation-delay:${.8 + lines.length * 1.6}s">${cards.map(([n, t]) => `<div class="ec"><b>${esc(n)}</b><span>${esc(t)}</span></div>`).join('')}</div>
    <div class="efoot" style="animation-delay:${1.2 + lines.length * 1.6}s">${flagBars(S.flags)}
    <h3>Endings found ${meta.endings.length} / 4</h3><div class="found">${all.map(k => `<div class="${meta.endings.includes(k) ? 'got' : ''}"><b>${meta.endings.includes(k) ? esc(ENDINGS[k].title) : '???'}</b><span>${esc(hints[k])}</span></div>`).join('')}</div>
    <p class="next">${esc(SEASON.next)}</p><div class="row"><button class="big" id="again">Play again</button><button id="menu2">Main menu</button></div></div></div>`, 'dim end');
  $('again').onclick = () => { au.sfxPlay('select'); playFrom(fresh()); };
  $('menu2').onclick = () => title();
}

// --------------------------------------------------------------- menus
function togglePause() {
  if ($('pause').hidden) {
    paused = true; $('pause').hidden = false; renderPause();
  } else { paused = false; $('pause').hidden = true; }
}
function renderPause(tab = 'menu') {
  const p = $('pause');
  if (tab === 'menu') p.innerHTML = `<div class="pcard menu"><h2>Paused</h2><p class="sub">Episode ${S.ep} · ${esc(EPISODES[S.ep]?.title || '')}</p>
    <button id="pRes" class="big">Resume</button><button id="pLed">The ledger</button><button id="pSet">Settings</button><button id="pRestart">Restart scene</button><button id="pQuit">Save &amp; quit</button></div>`;
  if (tab === 'ledger') p.innerHTML = `<div class="pcard"><h2>The ledger</h2><p class="sub">How the season sees you so far. Endings depend on these.</p>${flagBars(S.flags)}
    <h3>They'll remember</h3><ul class="mem">${memories().map(m => `<li>${esc(m)}</li>`).join('') || '<li>Nothing yet.</li>'}</ul><button id="pBack">Back</button></div>`;
  if (tab === 'settings') { p.innerHTML = `<div class="pcard"><h2>Settings</h2>${settingsHtml()}<button id="pBack">Back</button></div>`; bindSettings(); }
  const on = (id, f) => { const e = $(id); if (e) e.onclick = f; };
  on('pRes', togglePause); on('pLed', () => renderPause('ledger')); on('pSet', () => renderPause('settings')); on('pBack', () => renderPause());
  on('pQuit', () => location.reload());
  on('pRestart', () => { location.hash = 'resume'; location.reload(); });
}
function memories() {
  const st = S.story, m = [];
  const M = { kept_rocket: 'You kept the tin rocket.', dumped_rocket: 'You threw the rocket in the swamp.', gave_rocket_benny: 'You gave Benny the rocket.', honest_with_counselor: 'Marisol told the counselor the truth.', opened_door_to_calla: 'You asked Calla what she wanted.', paid_lyle_debt: 'You paid Benny\'s debt to Lyle.', fake_card: 'You gave Calla a blank card.', ramon_free: 'You bailed Ramón out.', has_lawyer: 'You retained a lawyer.', tipped_valcourts: 'You sold out Doc Pruitt.', knows_teo: 'You learned Teo Brandt\'s name.', sent_ines_money: 'You sent Inés everything.', got_vesper: 'You stole Dutch his Vesper GT.', teo_free: 'You let Teo Brandt run.', swapped_package: 'You swapped Augustin\'s package.', copied_ledger: 'Marisol copied the Valcourt ledger.', freed_pocket: 'You let Pocket go.', took_custody: 'You took the Bureau\'s deal.' };
  for (const k in M) if (st[k]) m.push(M[k]);
  return m;
}
function settingsHtml() {
  const sel = (id, v, opts) => `<select id="${id}">${opts.map(([k, l]) => `<option value="${k}"${String(v) === String(k) ? ' selected' : ''}>${l}</option>`).join('')}</select>`;
  return `<div class="set">
    <label>Choice &amp; QTE timers ${sel('sTimers', settings.timers, [['normal', 'Normal'], ['relaxed', 'Relaxed'], ['story', 'Story (very generous)'], ['off', 'No choice timer']])}</label>
    <label>Text speed ${sel('sSpeed', settings.speed, [[.6, 'Slow'], [1, 'Normal'], [2, 'Fast'], [6, 'Instant-ish']])}</label>
    <label>Music <input id="sMusic" type="range" min="0" max="1" step=".05" value="${settings.music}"></label>
    <label>Sound effects <input id="sSfx" type="range" min="0" max="1" step=".05" value="${settings.sfx}"></label>
    <label class="chk"><input id="sToasts" type="checkbox"${settings.toasts ? ' checked' : ''}> Show "they'll remember that" notices</label></div>`;
}
function bindSettings() {
  const sv = () => store.set('settings', settings);
  $('sTimers').onchange = e => { settings.timers = e.target.value; sv(); };
  $('sSpeed').onchange = e => { settings.speed = +e.target.value; sv(); };
  $('sMusic').oninput = e => { settings.music = +e.target.value; au.setVol('music', settings.music); sv(); };
  $('sSfx').oninput = e => { settings.sfx = +e.target.value; au.setVol('sfx', settings.sfx); sv(); };
  $('sToasts').onchange = e => { settings.toasts = e.target.checked; sv(); };
}
function openLog() {
  if (!S) return; paused = true; const p = $('pause'); p.hidden = false;
  p.innerHTML = `<div class="pcard log"><h2>Conversation log</h2><div class="hist">${S.hist.slice(-80).map(h => `<p>${h.n ? `<b>${esc(h.n)}</b> ` : ''}${h.n ? '' : '<i>'}${esc(h.t)}${h.n ? '' : '</i>'}</p>`).join('')}</div><button id="pBack">Close</button></div>`;
  const h = p.querySelector('.hist'); h.scrollTop = h.scrollHeight;
  $('pBack').onclick = () => { paused = false; p.hidden = true; };
}

function title() {
  S = null; setHud(false); clearStage(); bd.set('title'); au.setMood('title'); $('pause').hidden = true; paused = false;
  const save = store.get('save', null);
  screen(`<div class="title"><div class="logo"><span class="salt">SALT</span><span class="amp">&amp;</span><span class="neon">NEON</span></div>
    <p class="tag">${SEASON.season} — ${SEASON.subtitle}</p>
    <nav>${save ? `<button class="big" id="tCont">Continue <small>Episode ${save.ep} · ${esc(EPISODES[save.ep]?.title || '')}</small></button>` : ''}
    <button class="${save ? '' : 'big'}" id="tNew">New season</button><button id="tEps">Episodes</button><button id="tEnd">Endings ${meta.endings.length}/4</button><button id="tSet">Settings</button></nav>
    <p class="tiny">An original interactive crime drama in 11 episodes. Choices are timed. Your partner will remember.<br>Keys: 1–3 choose · Space advance · L log · Esc pause. Touch works too.</p></div>`, 'title');
  const on = (id, f) => { const e = $(id); if (e) e.onclick = () => { au.sfxPlay('select'); f(); }; };
  on('tCont', () => playFrom(save));
  on('tNew', () => { if (save && !$('tNew').dataset.sure) { $('tNew').dataset.sure = 1; $('tNew').textContent = 'Start over? Click again'; return; } playFrom(fresh()); });
  on('tEps', episodesMenu); on('tEnd', endingsMenu);
  on('tSet', () => { screen(`<div class="pcard"><h2>Settings</h2>${settingsHtml()}<button id="pBack">Back</button></div>`, 'title'); bindSettings(); $('pBack').onclick = title; });
  keyHandler = null;
}
function episodesMenu() {
  screen(`<div class="pcard wide"><h2>Episodes</h2><p class="sub">Replay any episode you've reached, from the choices you'd made by then.</p><div class="eplist">${EPISODES.map((e, i) => {
    const ok = i <= meta.unlocked && meta.snaps[i];
    return `<button class="ep${ok ? '' : ' locked'}" data-i="${i}" ${ok ? '' : 'disabled'}><em>${i}</em><b>${ok ? esc(e.title) : 'Locked'}</b></button>`;
  }).join('')}</div><button id="pBack">Back</button></div>`, 'title');
  document.querySelectorAll('.ep:not(.locked)').forEach(b => b.onclick = () => { au.sfxPlay('select'); playFrom(clone(meta.snaps[b.dataset.i])); });
  $('pBack').onclick = title;
}
function endingsMenu() {
  const hints = { road: 'High Trust, high Freedom, low Heat.', cage: 'High Loyalty with high Heat.', burn: 'High Heat with low Trust.', split: 'High Freedom with low Trust.' };
  screen(`<div class="pcard wide"><h2>Endings</h2><div class="found">${Object.keys(ENDINGS).map(k => `<div class="${meta.endings.includes(k) ? 'got' : ''}"><b>${meta.endings.includes(k) ? esc(ENDINGS[k].title) : '???'}</b><span>${esc(hints[k])}</span></div>`).join('')}</div><button id="pBack">Back</button></div>`, 'title');
  $('pBack').onclick = title;
}

// --------------------------------------------------------------- boot
function debugView() {
  const q = new URLSearchParams(location.search); const v = q.get('view'); if (!v) return false;
  $('press').remove(); bd.setScene(v, (q.get('cast') || 'WADE,MARISOL').split(','), (q.get('cast') || 'WADE').split(',')[0]);
  const shot = q.get('shot'); setTimeout(() => { if (shot === 'wide') bd.wide(); else if (shot === 'close') bd.closeUp((q.get('cast') || 'WADE').split(',')[0]); else if (shot) bd.focus(shot); }, 200);
  return true;
}
function boot() {
  if (debugView()) return;
  $('pressMsg').textContent = 'Press any key or tap to begin';
  const start = () => {
    removeEventListener('keydown', start); removeEventListener('pointerdown', start); au.start(); au.setMood('title'); $('press').remove();
    const save = store.get('save', null);
    if (location.hash === '#resume' && save) { history.replaceState(null, '', location.pathname); playFrom(save); } else title();
  };
  addEventListener('keydown', start); addEventListener('pointerdown', start);
  bd.set('title');
}
window.claude?.hot?.snapshot?.(() => ({}));
boot();
