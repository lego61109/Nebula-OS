// Procedural animated backdrops. Every scene is painted live on a canvas.

const SKY = {
  night:  { s: ['#07041a', '#1b0b3d', '#4a1858'], sun: null, moon: true, stars: 1, water: ['#12082e', '#05020f'], lit: 1 },
  dawn:   { s: ['#1c2a5e', '#a75c8e', '#ffb48a'], sun: { y: .9, r: .07, c: '#ffd9a0' }, stars: .2, water: ['#6b4a7a', '#1e1a3c'], lit: .3 },
  day:    { s: ['#1f78d1', '#6fc0ef', '#ffe7c2'], sun: { y: .18, r: .045, c: '#fff6d8' }, stars: 0, water: ['#2aa7c9', '#0d5a85'], lit: 0 },
  sunset: { s: ['#2a0c4c', '#b12c6c', '#ff7a3d', '#ffd166'], sun: { y: .86, r: .13, c: '#ffcf5a', synth: true }, stars: .1, water: ['#7a2a5e', '#1a0b2e'], lit: .7 },
  dusk:   { s: ['#0f0930', '#4d2378', '#ff5f8a'], sun: { y: 1.02, r: .1, c: '#ff8a7a' }, stars: .6, water: ['#3a1a52', '#0b0620'], lit: .9 },
};

// bg presets
const P = {
  title:            { o: 'sunset', grid: 1, palms: 2, city: 'far' },
  prison:           { i: { wall: ['#3a3f4c', '#1d2029'], lamp: '#e8f1ff', win: 'day', bars: 1, tube: 1 } },
  swamp_night:      { o: 'night', water: 1, mangrove: 1, search: 1, fog: 1 },
  inlet_night:      { o: 'night', water: 1, mangrove: 1, fog: 1, fireflies: 1 },
  channel_night:    { o: 'night', water: 1, mangrove: .5, search: 1, flare: 1 },
  shack_dawn:       { o: 'dawn', water: 1, mangrove: 1, shack: 1 },
  swamp_day:        { o: 'day', water: 1, mangrove: 1, shack: 1 },
  garage:           { i: { wall: ['#4b3a2e', '#1c1511'], lamp: '#ffd59a', win: 'day', door: 1, tools: 1, neon: 'OPEN', nc: '#ff3d7f' } },
  garage_night:     { i: { wall: ['#1f2430', '#0b0d12'], lamp: '#9ec7ff', win: 'night', door: 1, tools: 1, alarm: 1 } },
  marina_day:       { o: 'day', water: 1, boats: 1, palms: 2, city: 'far', dock: 1 },
  marina_night:     { o: 'night', water: 1, boats: 1, dock: 1, headlights: 1, fog: 1 },
  marina_fire:      { o: 'night', water: 1, boats: 1, dock: 1, fire: 1 },
  warehouse:        { i: { wall: ['#2a2e34', '#0f1114'], lamp: '#ffe2a8', win: 'night', crates: 1, tube: 1 } },
  warehouse_night:  { i: { wall: ['#1c1d24', '#07070a'], lamp: '#ff6a3d', win: 'night', crates: 1, fire: 1 } },
  alley_night:      { o: 'night', city: 'near', rain: 1, neon: 'SHELL SHACK', nc: '#2ad1c9', wet: 1 },
  motel_night:      { i: { wall: ['#3a2440', '#150b19'], lamp: '#ffb36b', win: 'night', blinds: 1, neon: 'MOONRISE', nc: '#ff2e88', bed: 1 } },
  motel_day:        { i: { wall: ['#6b5a4a', '#2a211a'], lamp: '#fff0c8', win: 'day', blinds: 1, bed: 1 } },
  island_night:     { o: 'night', water: 1, palms: 3, search: 1 },
  gate_day:         { o: 'day', fence: 1, road: 1 },
  shack_day:        { i: { wall: ['#6b5642', '#2b2219'], lamp: '#ffe9b8', win: 'day', blinds: 1, fan: 1 } },
  shack_night:      { i: { wall: ['#2b2234', '#0d0a12'], lamp: '#ffb070', win: 'night', blinds: 1, fan: 1 } },
  highway_day:      { o: 'day', road: 1, palms: 4, billboard: 1 },
  apartment_trashed:{ i: { wall: ['#4a4038', '#1a1512'], lamp: '#fff1d0', win: 'day', blinds: 1, mess: 1 } },
  pier_sunset:      { o: 'sunset', water: 1, wheel: 1, crowd: 1, dock: 1 },
  car_night:        { o: 'night', city: 'far', rain: 1, carframe: 1 },
  jail:             { i: { wall: ['#4c5246', '#1c1f1a'], lamp: '#e8ffe0', win: null, bars: 1, tube: 1 } },
  apartment:        { i: { wall: ['#7a6656', '#2c231c'], lamp: '#ffe6b8', win: 'day', blinds: 1, fan: 1 } },
  apartment_night:  { i: { wall: ['#2a2040', '#0c0816'], lamp: '#ff9a6b', win: 'night', blinds: 1, fan: 1, tvglow: 1 } },
  boardwalk_night:  { o: 'night', water: 1, palms: 3, neon: 'CORAL ROW', nc: '#ff2e88', crowd: 1, dock: 1 },
  barber:           { i: { wall: ['#2f5a5a', '#112222'], lamp: '#fff7e0', win: 'day', mirror: 1, pole: 1 } },
  clinic:           { i: { wall: ['#d8e8e4', '#6c8580'], lamp: '#ffffff', win: 'night', tube: 1, neon: '24 HR', nc: '#2ad1c9' } },
  court_day:        { o: 'day', city: 'near', fence: 1, hoop: 1, palms: 2 },
  diner:            { i: { wall: ['#b8323d', '#3d0d12'], lamp: '#fff0c0', win: 'dawn', blinds: 0, neon: 'EAT', nc: '#7fd1ff', counter: 1 } },
  causeway_night:   { o: 'night', water: 1, city: 'far', road: 1, bridge: 1 },
  balcony_day:      { o: 'day', water: 1, city: 'near', palms: 2, rail: 1 },
  backroom:         { i: { wall: ['#2a1630', '#0b050e'], lamp: '#ffcf7a', win: null, table: 1, smoke: 1 } },
  estate_day:       { o: 'day', water: 1, palms: 4, mansion: 1 },
  estate_dawn:      { o: 'dawn', water: 1, palms: 4, mansion: 1, smokeplume: 1 },
  kitchen:          { i: { wall: ['#e8dcc4', '#8a7a62'], lamp: '#fff4dc', win: 'day', blinds: 0, counter: 1 } },
  office:           { i: { wall: ['#f0d6dc', '#8a6a72'], lamp: '#ffffff', win: 'day', blinds: 1, table: 1 } },
  rooftop_night:    { o: 'night', city: 'near', water: 1, rail: 1 },
  club:             { i: { wall: ['#1a0630', '#060010'], lamp: '#ff2e88', win: null, lasers: 1, crowd: 1, neon: 'FLAMENCO', nc: '#ff2e88' } },
  bank_ext:         { o: 'day', city: 'near', bank: 1, palms: 2 },
  bank_int:         { i: { wall: ['#c8b89a', '#4a4030'], lamp: '#fff2d0', win: null, columns: 1, smoke: 1, alarm: 1 } },
  van_night:        { o: 'night', road: 1, city: 'far', carframe: 1 },
  beach_day:        { o: 'day', water: 1, sand: 1, palms: 3, waves: 1 },
  beach_night:      { o: 'night', water: 1, sand: 1, palms: 2, waves: 1, city: 'far' },
  party_night:      { o: 'night', water: 1, mansion: 1, palms: 3, lasers: 1, crowd: 1, lanterns: 1 },
  laundry:          { i: { wall: ['#5a6a78', '#1e252c'], lamp: '#e8f4ff', win: null, dryers: 1, tube: 1 } },
  concert:          { o: 'night', stage: 1, lasers: 1, crowd: 1 },
  dock_night:       { o: 'night', water: 1, crates: 1, dock: 1, search: 1, drone: 1 },
  tent_night:       { o: 'night', tent: 1, lanterns: 1, palms: 2 },
  airport_sunset:   { o: 'sunset', runway: 1, plane: 1 },
  runway_sunset:    { o: 'sunset', runway: 1, fence: 1, plane: 2 },
  study:            { i: { wall: ['#3a2418', '#120a06'], lamp: '#ffc070', win: 'night', blinds: 1, books: 1, table: 1 } },
  pier_night:       { o: 'night', water: 1, dock: 1, boathouse: 1, fog: 1 },
  bureau:           { i: { wall: ['#2a3550', '#0c1222'], lamp: '#dfe8ff', win: 'dawn', blinds: 1, tube: 1, table: 1 } },
  road_sunrise:     { o: 'dawn', road: 1, pines: 1 },
  split_dusk:       { o: 'dusk', fork: 1, city: 'far', pines: 1 },
};

// seeded rng
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

export class Backdrop {
  constructor(canvas) {
    this.c = canvas; this.x = canvas.getContext('2d');
    this.name = 'title'; this.prev = null; this.fade = 1; this.t0 = performance.now();
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.shake = 0; this.flash = 0;
    addEventListener('resize', () => this.size()); this.size();
    this.grain = this.makeGrain();
    const loop = now => { this.draw(now); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }
  size() {
    const d = Math.min(devicePixelRatio || 1, 2);
    this.w = innerWidth; this.h = innerHeight;
    this.c.width = this.w * d; this.c.height = this.h * d; this.d = d;
    this.cache = {};
  }
  makeGrain() {
    const g = document.createElement('canvas'); g.width = g.height = 160;
    const x = g.getContext('2d'); const im = x.createImageData(160, 160);
    for (let i = 0; i < im.data.length; i += 4) { const v = Math.random() * 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 18; }
    x.putImageData(im, 0, 0); return g;
  }
  set(name) {
    if (!P[name]) name = 'title';
    if (name === this.name) return;
    this.prev = this.name; this.name = name; this.fade = 0;
  }
  hit(n = 1) { this.shake = Math.max(this.shake, 14 * n); this.flash = .5 * n; }

  draw(now) {
    const x = this.x, t = this.reduced ? 0 : (now - this.t0) / 1000;
    x.setTransform(this.d, 0, 0, this.d, 0, 0);
    const sx = (Math.random() - .5) * this.shake, sy = (Math.random() - .5) * this.shake;
    this.shake *= .88;
    x.save(); x.translate(sx, sy);
    if (this.fade < 1 && this.prev) {
      this.paint(this.prev, t); this.fade = Math.min(1, this.fade + .025);
      x.globalAlpha = this.fade; this.paint(this.name, t); x.globalAlpha = 1;
    } else this.paint(this.name, t);
    x.restore();
    if (this.flash > .01) { x.fillStyle = `rgba(255,240,230,${this.flash})`; x.fillRect(0, 0, this.w, this.h); this.flash *= .85; }
    // grain + vignette
    x.globalAlpha = 1;
    const gp = x.createPattern(this.grain, 'repeat');
    x.save(); x.translate((t * 937) % 160, (t * 613) % 160); x.fillStyle = gp; x.fillRect(-160, -160, this.w + 320, this.h + 320); x.restore();
    const v = x.createRadialGradient(this.w / 2, this.h / 2, Math.min(this.w, this.h) * .35, this.w / 2, this.h / 2, Math.max(this.w, this.h) * .75);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.65)');
    x.fillStyle = v; x.fillRect(0, 0, this.w, this.h);
  }

  paint(name, t) {
    const p = P[name]; const x = this.x, W = this.w, H = this.h;
    const drift = Math.sin(t * .05) * 12;
    if (p.i) return this.interior(p.i, t, drift);
    const sky = SKY[p.o]; const hz = H * (p.road || p.runway || p.fork ? .52 : .58);
    // sky
    const g = x.createLinearGradient(0, 0, 0, hz);
    sky.s.forEach((c, i) => g.addColorStop(i / (sky.s.length - 1), c));
    x.fillStyle = g; x.fillRect(0, 0, W, hz + 2);
    if (sky.stars) this.stars(sky.stars, hz, t);
    if (sky.moon) this.moon(W * .78 + drift * .3, H * .17, Math.min(W, H) * .045);
    if (sky.sun) this.sun(W * .5 + drift * .2, hz * sky.sun.y, Math.min(W, H) * sky.sun.r * 2.2, sky.sun, hz);
    this.clouds(p.o, hz, t);
    if (p.smokeplume) this.plume(W * .7, hz, t);
    if (p.city) this.city(p.city, hz, t, sky.lit, drift);
    if (p.mansion) this.mansion(hz, drift, sky.lit);
    if (p.bank) this.bank(hz, drift);
    if (p.pines) this.pines(hz, drift);
    if (p.wheel) this.wheel(W * .78 + drift * .6, hz - H * .02, Math.min(W, H) * .2, t);
    if (p.stage) this.stage(hz, t);
    // ground / water
    if (p.water) this.water(sky, hz, t, p);
    else if (p.grid) { this.water(sky, hz, t, p); this.grid(hz, t); }
    else this.ground(p, sky, hz);
    if (p.sand) this.sand(hz, t, p);
    if (p.road || p.runway || p.fork) this.road(hz, t, p);
    if (p.bridge) this.bridgeRail(hz, t);
    if (p.dock) this.dock(hz);
    if (p.boats) this.boats(hz, t);
    if (p.boathouse) this.boathouse(hz);
    if (p.shack) this.shack(hz, drift);
    if (p.tent) this.tent(hz, t);
    if (p.fence) this.fence(hz);
    if (p.hoop) this.hoop(hz);
    if (p.billboard) this.billboard(hz, drift);
    if (p.plane) this.plane(hz, t, p.plane);
    if (p.mangrove) this.mangrove(hz, p.mangrove, t);
    if (p.palms) this.palms(p.palms, hz, t, sky);
    if (p.crates) this.crates(hz);
    if (p.lanterns) this.lanterns(hz, t);
    if (p.crowd) this.crowd(t, p.o === 'day' ? '#2a2236' : '#06030c');
    if (p.neon) this.neon(p.neon, p.nc, W * .3, H * .2, t);
    if (p.search) this.searchlights(hz, t);
    if (p.lasers) this.lasers(t);
    if (p.headlights) this.headlights(hz, t);
    if (p.flare) this.flareGlow(t);
    if (p.drone) this.drone(t);
    if (p.fire) this.fire(hz, t);
    if (p.fireflies) this.fireflies(t);
    if (p.fog) this.fog(hz, t);
    if (p.rain) this.rain(t);
    if (p.rail) this.rail();
    if (p.carframe) this.carframe(t);
  }

  // ---------- sky parts
  stars(a, hz, t) {
    const x = this.x, r = rng(7);
    for (let i = 0; i < 160; i++) {
      const sx = r() * this.w, sy = r() * hz * .9, tw = .5 + .5 * Math.sin(t * (1 + r() * 3) + i);
      x.fillStyle = `rgba(255,240,255,${a * tw * (1 - sy / hz) * .9})`;
      x.fillRect(sx, sy, r() < .1 ? 2 : 1.2, r() < .1 ? 2 : 1.2);
    }
  }
  moon(cx, cy, r) {
    const x = this.x;
    const g = x.createRadialGradient(cx, cy, r * .5, cx, cy, r * 5);
    g.addColorStop(0, 'rgba(255,220,255,.35)'); g.addColorStop(1, 'rgba(255,220,255,0)');
    x.fillStyle = g; x.fillRect(cx - r * 5, cy - r * 5, r * 10, r * 10);
    x.fillStyle = '#fbeaff'; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill();
    x.fillStyle = 'rgba(180,150,200,.35)'; x.beginPath(); x.arc(cx - r * .3, cy - r * .2, r * .22, 0, 7); x.arc(cx + r * .35, cy + r * .3, r * .15, 0, 7); x.fill();
  }
  sun(cx, cy, r, s, hz) {
    const x = this.x;
    const g = x.createRadialGradient(cx, cy, r * .3, cx, cy, r * 3.2);
    g.addColorStop(0, s.c + 'aa'); g.addColorStop(1, s.c + '00');
    x.fillStyle = g; x.fillRect(cx - r * 3.2, cy - r * 3.2, r * 6.4, r * 6.4);
    x.save(); x.beginPath(); x.rect(0, 0, this.w, hz); x.clip();
    const sg = x.createLinearGradient(0, cy - r, 0, cy + r);
    sg.addColorStop(0, '#fff2a8'); sg.addColorStop(.5, s.c); sg.addColorStop(1, '#ff3d7f');
    x.fillStyle = sg; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill();
    if (s.synth) { // horizontal cut bands
      x.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < 7; i++) { const yy = cy + r * (.1 + i * .14); x.fillRect(cx - r, yy, r * 2, 2 + i * 1.6); }
      x.globalCompositeOperation = 'source-over';
    }
    x.restore();
  }
  clouds(o, hz, t) {
    const x = this.x, r = rng(31);
    const col = { night: 'rgba(80,40,110,.35)', dawn: 'rgba(255,190,200,.35)', day: 'rgba(255,255,255,.55)', sunset: 'rgba(255,120,140,.4)', dusk: 'rgba(160,80,160,.35)' }[o];
    x.fillStyle = col;
    for (let i = 0; i < 7; i++) {
      const w = this.w * (.15 + r() * .25), y = hz * (.12 + r() * .5), sp = 4 + r() * 8;
      const cx = ((r() * this.w + t * sp) % (this.w + w * 2)) - w;
      x.beginPath(); x.ellipse(cx, y, w * .5, 6 + r() * 10, 0, 0, 7); x.fill();
      x.beginPath(); x.ellipse(cx + w * .2, y - 6, w * .3, 5 + r() * 8, 0, 0, 7); x.fill();
    }
  }
  plume(cx, hz, t) {
    const x = this.x;
    for (let i = 0; i < 26; i++) {
      const k = (i / 26 + t * .02) % 1; const y = hz - k * hz * .8; const r = 10 + k * 70;
      x.fillStyle = `rgba(40,30,40,${.35 * (1 - k)})`; x.beginPath(); x.arc(cx + Math.sin(k * 6 + t * .3) * 30 + k * 80, y, r, 0, 7); x.fill();
    }
  }
  city(kind, hz, t, lit, drift) {
    const x = this.x, near = kind === 'near';
    const layers = near ? [[.55, .32, '#1a0f2e', 3], [.8, .22, '#0b0616', 11]] : [[.25, .12, '#2b1448', 5], [.4, .08, '#160a28', 9]];
    for (const [sc, hmax, col, seed] of layers) {
      const r = rng(seed); let px = -20 + drift * sc;
      x.fillStyle = col;
      const bs = [];
      while (px < this.w + 40) {
        const bw = 18 + r() * (near ? 70 : 40), bh = this.h * (hmax * (.3 + r() * .9));
        bs.push([px, bw, bh]); x.fillRect(px, hz - bh, bw, bh + 2);
        if (r() < .25) x.fillRect(px + bw / 2 - 1, hz - bh - 14, 2, 14);
        px += bw + r() * 6;
      }
      if (lit > 0) for (const [bx, bw, bh] of bs) {
        const wr = rng(Math.floor(bx * 13));
        for (let yy = hz - bh + 6; yy < hz - 4; yy += near ? 9 : 6) for (let xx = bx + 3; xx < bx + bw - 3; xx += near ? 7 : 5) {
          if (wr() < .28 * lit) { const fl = Math.sin(t * .5 + xx * yy) > .97 ? .2 : 1; x.fillStyle = wr() < .2 ? `rgba(255,80,160,${.8 * fl})` : `rgba(255,214,140,${.75 * fl})`; x.fillRect(xx, yy, near ? 3 : 2, near ? 4 : 2); }
        }
      }
      if (lit > .5 && near) { // rooftop neon
        const nr = rng(seed + 99);
        for (const [bx, bw, bh] of bs) if (nr() < .2) { x.fillStyle = nr() < .5 ? '#ff2e88' : '#2ad1c9'; x.shadowColor = x.fillStyle; x.shadowBlur = 12; x.fillRect(bx + 2, hz - bh - 3, bw - 4, 2); x.shadowBlur = 0; }
      }
    }
  }
  mansion(hz, drift, lit) {
    const x = this.x, W = this.w, cx = W * .5 + drift * .5, w = Math.min(W * .5, 520), h = this.h * .16;
    x.fillStyle = lit ? '#2a2038' : '#f6f0e6'; x.fillRect(cx - w / 2, hz - h, w, h);
    x.fillStyle = lit ? '#1c1528' : '#e6ddd0'; x.fillRect(cx - w * .2, hz - h * 1.45, w * .4, h * .5);
    x.fillStyle = lit ? '#3a1d2a' : '#d9654a'; x.beginPath(); x.moveTo(cx - w * .55, hz - h); x.lineTo(cx, hz - h * 1.25); x.lineTo(cx + w * .55, hz - h); x.fill();
    for (let i = 0; i < 9; i++) { x.fillStyle = lit ? 'rgba(255,200,120,.9)' : '#7fb7d0'; x.fillRect(cx - w / 2 + 16 + i * (w - 32) / 9, hz - h * .7, (w - 32) / 18, h * .4); }
    for (let i = 0; i < 6; i++) { x.fillStyle = lit ? '#3a2e48' : '#fffaf2'; x.fillRect(cx - w * .3 + i * w * .12, hz - h, 6, h); }
  }
  bank(hz, drift) {
    const x = this.x, cx = this.w * .5 + drift * .4, w = Math.min(this.w * .55, 600), h = this.h * .3;
    x.fillStyle = '#efe4cf'; x.fillRect(cx - w / 2, hz - h, w, h);
    x.fillStyle = '#d8c9ae'; x.beginPath(); x.moveTo(cx - w * .55, hz - h); x.lineTo(cx, hz - h * 1.22); x.lineTo(cx + w * .55, hz - h); x.fill();
    for (let i = 0; i < 6; i++) { const px = cx - w * .42 + i * w * .168; const cg = x.createLinearGradient(px, 0, px + 18, 0); cg.addColorStop(0, '#fffaf0'); cg.addColorStop(1, '#bfae90'); x.fillStyle = cg; x.fillRect(px, hz - h * .9, 18, h * .9); }
    x.fillStyle = '#2a2a30'; x.fillRect(cx - 26, hz - h * .45, 52, h * .45);
    x.fillStyle = '#5a4a2a'; x.font = `600 ${Math.max(12, w * .035)}px "Big Shoulders Display", sans-serif`; x.textAlign = 'center'; x.fillText('BANCO MERIDIANO', cx, hz - h * .93); x.textAlign = 'start';
  }
  pines(hz, drift) {
    const x = this.x, r = rng(5);
    for (let layer = 0; layer < 2; layer++) {
      x.fillStyle = layer ? '#0f1a1c' : '#25304a';
      for (let px = -20; px < this.w + 20; px += 14 + r() * 18) {
        const h = 40 + r() * 70 * (layer + 1), bx = px + drift * (layer + .5) * .3;
        x.beginPath(); x.moveTo(bx, hz - h); x.lineTo(bx - h * .22, hz + 2); x.lineTo(bx + h * .22, hz + 2); x.fill();
      }
    }
  }
  wheel(cx, cy, R, t) {
    const x = this.x; x.save();
    x.strokeStyle = '#1a0b22'; x.lineWidth = 4;
    x.beginPath(); x.moveTo(cx - R * .4, cy + R * 1.15); x.lineTo(cx, cy); x.lineTo(cx + R * .4, cy + R * 1.15); x.stroke();
    x.beginPath(); x.arc(cx, cy, R, 0, 7); x.stroke();
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2 + t * .08;
      x.strokeStyle = '#1a0b22'; x.lineWidth = 2; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); x.stroke();
      x.fillStyle = i % 2 ? '#ff2e88' : '#ffd166'; x.shadowColor = x.fillStyle; x.shadowBlur = 10;
      x.beginPath(); x.arc(cx + Math.cos(a) * R, cy + Math.sin(a) * R, 4, 0, 7); x.fill(); x.shadowBlur = 0;
      x.fillStyle = '#1a0b22'; x.fillRect(cx + Math.cos(a) * R - 6, cy + Math.sin(a) * R + 4, 12, 10);
    }
    x.restore();
  }
  stage(hz, t) {
    const x = this.x, W = this.w, H = this.h;
    x.fillStyle = '#0b0614'; x.fillRect(W * .15, hz - H * .28, W * .7, H * .28);
    x.fillStyle = '#16102a'; x.fillRect(W * .12, hz - H * .32, W * .76, H * .05);
    for (let i = 0; i < 5; i++) { const on = Math.sin(t * 4 + i) > 0; x.fillStyle = on ? '#ff2e88' : '#2ad1c9'; x.shadowColor = x.fillStyle; x.shadowBlur = 18; x.fillRect(W * (.2 + i * .15), hz - H * .25, W * .05, H * .2); x.shadowBlur = 0; }
  }
  // ---------- ground
  water(sky, hz, t, p) {
    const x = this.x, W = this.w, H = this.h;
    const g = x.createLinearGradient(0, hz, 0, H); g.addColorStop(0, sky.water[0]); g.addColorStop(1, sky.water[1]);
    x.fillStyle = g; x.fillRect(0, hz, W, H - hz);
    // reflection column
    const rc = sky.sun ? sky.sun.c : sky.moon ? '#f2d8ff' : null;
    for (let i = 0; i < 46; i++) {
      const k = i / 46, y = hz + (H - hz) * k * k + 2, len = (20 + 160 * k) * (0.6 + 0.4 * Math.sin(t * 1.3 + i * 1.7));
      const cx = W * (sky.moon ? .78 : .5) + Math.sin(t * .8 + i) * 8 * k;
      if (rc) { x.fillStyle = rc; x.globalAlpha = .55 * (1 - k * .6); x.fillRect(cx - len / 2, y, len, 1 + k * 2); x.globalAlpha = 1; }
      x.fillStyle = 'rgba(255,255,255,.07)';
      const ox = ((i * 97 + t * (10 + k * 30)) % (W + 200)) - 100; x.fillRect(ox, y, 30 + k * 80, 1);
    }
  }
  grid(hz, t) {
    const x = this.x, W = this.w, H = this.h; x.save(); x.strokeStyle = 'rgba(255,60,160,.55)'; x.lineWidth = 1.2; x.shadowColor = '#ff2e88'; x.shadowBlur = 6;
    for (let i = -20; i <= 20; i++) { x.beginPath(); x.moveTo(W / 2 + i * 8, hz); x.lineTo(W / 2 + i * W * .12, H); x.stroke(); }
    for (let i = 0; i < 16; i++) { const k = ((i + (t * .6) % 1) / 16); const y = hz + (H - hz) * k * k; x.globalAlpha = k; x.beginPath(); x.moveTo(0, y); x.lineTo(W, y); x.stroke(); }
    x.restore();
  }
  ground(p, sky, hz) {
    const x = this.x, g = x.createLinearGradient(0, hz, 0, this.h);
    const c = { night: ['#120a1e', '#05030a'], dawn: ['#4a3a4a', '#1a141e'], day: ['#c9b08a', '#6a5a44'], sunset: ['#5a2440', '#1a0a18'], dusk: ['#2a1838', '#0a0612'] }[p.o];
    g.addColorStop(0, c[0]); g.addColorStop(1, c[1]); x.fillStyle = g; x.fillRect(0, hz, this.w, this.h - hz);
  }
  sand(hz, t, p) {
    const x = this.x, W = this.w, H = this.h, sy = hz + (H - hz) * .45;
    x.fillStyle = p.o === 'night' ? '#2a2036' : '#f2d7a6';
    x.beginPath(); x.moveTo(0, sy + Math.sin(t) * 3); for (let i = 0; i <= 20; i++) x.lineTo(W * i / 20, sy + Math.sin(t * .9 + i * .8) * 4); x.lineTo(W, H); x.lineTo(0, H); x.fill();
    x.strokeStyle = 'rgba(255,255,255,.5)'; x.lineWidth = 2; x.beginPath(); for (let i = 0; i <= 20; i++) x.lineTo(W * i / 20, sy - 2 + Math.sin(t * .9 + i * .8) * 4); x.stroke();
  }
  road(hz, t, p) {
    const x = this.x, W = this.w, H = this.h;
    const roadCol = p.runway ? '#2a2430' : '#1d1a22';
    if (p.fork) {
      for (const dir of [-1, 1]) { x.fillStyle = roadCol; x.beginPath(); x.moveTo(W / 2 + dir * W * .3, hz); x.lineTo(W / 2 + dir * W * .3 + dir * 14, hz); x.lineTo(W / 2 + dir * 30, H); x.lineTo(W / 2 - dir * W * .25, H); x.fill(); }
      return;
    }
    x.fillStyle = roadCol; x.beginPath(); x.moveTo(W / 2 - 8, hz); x.lineTo(W / 2 + 8, hz); x.lineTo(W * .95, H); x.lineTo(W * .05, H); x.fill();
    x.fillStyle = p.runway ? '#ffffff' : '#ffd166';
    for (let i = 0; i < 14; i++) { const k = ((i + (t * 1.2) % 1) / 14); const y = hz + (H - hz) * k * k; const w = 1 + k * 8; x.globalAlpha = Math.min(1, k * 2); x.fillRect(W / 2 - w / 2, y, w, 2 + k * 26); }
    x.globalAlpha = 1;
    if (p.runway) for (let i = 0; i < 12; i++) { const k = i / 12; const y = hz + (H - hz) * k * k; x.fillStyle = i % 2 ? '#ff3d3d' : '#4fc1ff'; x.shadowColor = x.fillStyle; x.shadowBlur = 8; const off = 8 + (W * .45) * k * k; x.fillRect(W / 2 - off, y, 3, 3); x.fillRect(W / 2 + off, y, 3, 3); x.shadowBlur = 0; }
  }
  bridgeRail(hz, t) {
    const x = this.x, W = this.w, H = this.h; x.fillStyle = '#0a0612';
    x.fillRect(0, H * .82, W, 6); for (let px = ((-t * 120) % 60); px < W; px += 60) x.fillRect(px, H * .82, 5, H * .18);
    for (let i = 0; i < 6; i++) { const lx = ((i * 260 - t * 120) % (W + 300) + W + 300) % (W + 300) - 150; x.fillStyle = 'rgba(255,200,120,.9)'; x.shadowColor = '#ffc878'; x.shadowBlur = 20; x.beginPath(); x.arc(lx, H * .62, 4, 0, 7); x.fill(); x.shadowBlur = 0; x.fillStyle = '#0a0612'; x.fillRect(lx - 1, H * .62, 3, H * .2); }
  }
  dock(hz) {
    const x = this.x, W = this.w, H = this.h;
    x.fillStyle = '#2a1a14'; x.beginPath(); x.moveTo(W * .58, hz + 6); x.lineTo(W * .66, hz + 6); x.lineTo(W * 1.05, H); x.lineTo(W * .62, H); x.fill();
    x.fillStyle = '#140c0a'; for (let i = 0; i < 6; i++) { const k = i / 6; x.fillRect(W * (.6 + k * .3), hz + (H - hz) * k * .9, 6 + k * 14, 18 + k * 60); }
  }
  boats(hz, t) {
    const x = this.x, W = this.w;
    for (let i = 0; i < 4; i++) {
      const bx = W * (.08 + i * .13), by = hz + 18 + i * 9 + Math.sin(t * 1.4 + i) * 2;
      x.fillStyle = '#efe7da'; x.beginPath(); x.moveTo(bx, by); x.lineTo(bx + 60, by); x.lineTo(bx + 50, by + 10); x.lineTo(bx + 8, by + 10); x.fill();
      x.strokeStyle = '#efe7da'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(bx + 30, by); x.lineTo(bx + 30, by - 60 - i * 6); x.stroke();
    }
  }
  boathouse(hz) { const x = this.x, W = this.w; x.fillStyle = '#120b16'; x.fillRect(W * .12, hz - 70, 170, 76); x.beginPath(); x.moveTo(W * .12 - 10, hz - 70); x.lineTo(W * .12 + 85, hz - 110); x.lineTo(W * .12 + 180, hz - 70); x.fill(); x.fillStyle = 'rgba(255,190,110,.9)'; x.fillRect(W * .12 + 70, hz - 45, 26, 18); }
  shack(hz, drift) { const x = this.x, bx = this.w * .16 + drift * .5; x.fillStyle = '#2a1d16'; x.fillRect(bx, hz - 60, 120, 64); x.fillStyle = '#3d2a1f'; x.beginPath(); x.moveTo(bx - 12, hz - 60); x.lineTo(bx + 60, hz - 92); x.lineTo(bx + 132, hz - 60); x.fill(); for (let i = 0; i < 5; i++) x.fillRect(bx + i * 28, hz, 5, 30); x.fillStyle = 'rgba(255,200,120,.8)'; x.fillRect(bx + 20, hz - 40, 22, 16); }
  tent(hz, t) {
    const x = this.x, W = this.w, cx = W / 2, w = Math.min(W * .8, 820), h = this.h * .3;
    x.fillStyle = '#f2ebe0'; x.beginPath(); x.moveTo(cx - w / 2, hz + 40); x.lineTo(cx - w * .3, hz - h); x.lineTo(cx + w * .3, hz - h); x.lineTo(cx + w / 2, hz + 40); x.fill();
    const g = x.createRadialGradient(cx, hz - h * .3, 10, cx, hz - h * .3, w * .5); g.addColorStop(0, 'rgba(255,210,140,.6)'); g.addColorStop(1, 'rgba(255,210,140,0)'); x.fillStyle = g; x.fillRect(cx - w / 2, hz - h, w, h + 40);
    x.fillStyle = '#ffffff'; x.fillRect(cx - w * .32, hz + 10, w * .64, 18);
  }
  fence(hz) { const x = this.x, W = this.w, H = this.h; x.strokeStyle = 'rgba(20,16,24,.85)'; x.lineWidth = 1; const top = H * .55; for (let i = -H; i < W; i += 16) { x.beginPath(); x.moveTo(i, top); x.lineTo(i + H * .45, H); x.moveTo(i + H * .45, top); x.lineTo(i, H); x.stroke(); } x.fillStyle = '#141018'; x.fillRect(0, top - 4, W, 5); for (let i = 0; i < W; i += 140) x.fillRect(i, top - 4, 6, H - top); x.strokeStyle = '#141018'; for (let i = 0; i < W; i += 10) { x.beginPath(); x.arc(i, top - 12, 6, 0, 7); x.stroke(); } }
  hoop(hz) { const x = this.x, bx = this.w * .7; x.fillStyle = '#1a1a1a'; x.fillRect(bx, hz - 180, 8, 220); x.fillStyle = '#fff'; x.fillRect(bx - 50, hz - 200, 70, 46); x.strokeStyle = '#ff5a2a'; x.lineWidth = 3; x.beginPath(); x.ellipse(bx - 15, hz - 152, 20, 5, 0, 0, 7); x.stroke(); }
  billboard(hz, drift) { const x = this.x, bx = this.w * .62 + drift; x.fillStyle = '#18121e'; x.fillRect(bx + 60, hz - 120, 8, 130); x.fillStyle = '#ff2e88'; x.fillRect(bx, hz - 200, 200, 84); x.fillStyle = '#fff'; x.font = '800 26px "Big Shoulders Display", sans-serif'; x.fillText('VISIT PORT SOLANO', bx + 12, hz - 152); x.fillStyle = '#ffd166'; x.font = '600 14px Barlow, sans-serif'; x.fillText('Life is better in neon', bx + 12, hz - 130); x.fillStyle = '#fff'; x.beginPath(); x.ellipse(bx + 170, hz - 196, 14, 9, 0, 0, 7); x.fill(); }
  plane(hz, t, n) { const x = this.x, W = this.w; const k = (t * .03) % 1; const px = n === 2 ? W * (.2 + k * .8) : W * .62, py = n === 2 ? hz - k * hz * .6 : hz - 30; x.save(); x.translate(px, py); x.rotate(n === 2 ? -.18 : 0); x.fillStyle = '#120a1c'; x.beginPath(); x.ellipse(0, 0, 90, 12, 0, 0, 7); x.fill(); x.beginPath(); x.moveTo(-10, 0); x.lineTo(30, 46); x.lineTo(44, 46); x.lineTo(20, 0); x.fill(); x.beginPath(); x.moveTo(-70, -4); x.lineTo(-88, -38); x.lineTo(-74, -38); x.lineTo(-56, -4); x.fill(); x.fillStyle = Math.sin(t * 6) > 0 ? '#ff3d3d' : '#120a1c'; x.beginPath(); x.arc(-86, -38, 3, 0, 7); x.fill(); x.restore(); }
  mangrove(hz, a, t) {
    const x = this.x, W = this.w, H = this.h, r = rng(17);
    for (const side of [0, 1]) {
      const base = side ? W * (1 - .28 * a) : 0, wid = W * .28 * a;
      x.fillStyle = '#04070a';
      for (let i = 0; i < 9; i++) { const cx = base + r() * wid, cy = hz - 40 - r() * H * .25; x.beginPath(); x.ellipse(cx + Math.sin(t * .4 + i) * 3, cy, 40 + r() * 70, 30 + r() * 40, 0, 0, 7); x.fill(); }
      x.strokeStyle = '#04070a'; x.lineWidth = 3;
      for (let i = 0; i < 18; i++) { const sx = base + r() * wid, sy = hz - 20 - r() * 60; x.beginPath(); x.moveTo(sx, sy); x.quadraticCurveTo(sx + (r() - .5) * 60, hz - 10, sx + (r() - .5) * 90, hz + 20 + r() * 30); x.stroke(); }
    }
  }
  palms(n, hz, t, sky) {
    const x = this.x, W = this.w, H = this.h, r = rng(23 + n);
    for (let i = 0; i < n; i++) {
      const left = i % 2 === 0; const bx = left ? W * (.02 + r() * .14) : W * (.84 + r() * .14); const h = H * (.45 + r() * .3);
      const sw = Math.sin(t * .7 + i) * 10; const lean = (left ? 1 : -1) * (30 + r() * 40);
      const topx = bx + lean + sw, topy = H - h;
      x.strokeStyle = '#08040c'; x.lineWidth = 12; x.lineCap = 'round';
      x.beginPath(); x.moveTo(bx, H + 10); x.quadraticCurveTo(bx + lean * .2, H - h * .5, topx, topy); x.stroke();
      x.fillStyle = '#08040c';
      for (let f = 0; f < 8; f++) {
        const a = f / 8 * Math.PI * 2 + Math.sin(t + f) * .06; const len = 90 + r() * 60;
        const ex = topx + Math.cos(a) * len, ey = topy + Math.sin(a) * len * .55 + 30;
        x.beginPath(); x.moveTo(topx, topy); x.quadraticCurveTo((topx + ex) / 2 + Math.sin(a) * 18, (topy + ey) / 2 - 30, ex, ey); x.quadraticCurveTo((topx + ex) / 2, (topy + ey) / 2 - 8, topx, topy + 4); x.fill();
      }
    }
  }
  crates(hz) { const x = this.x, W = this.w, H = this.h; const cs = [[.05, .2, .16], [.16, .16, .12], [.78, .22, .18], [.72, .12, .1]]; for (const [cx, w, h] of cs) { x.fillStyle = '#2a1e14'; x.fillRect(W * cx, H - H * h - H * .05, W * w * .6, H * h); x.strokeStyle = '#140e08'; x.lineWidth = 3; x.strokeRect(W * cx, H - H * h - H * .05, W * w * .6, H * h); x.beginPath(); x.moveTo(W * cx, H - H * .05); x.lineTo(W * cx + W * w * .6, H - H * h - H * .05); x.stroke(); } }
  lanterns(hz, t) { const x = this.x, W = this.w; for (let i = 0; i < 14; i++) { const lx = W * i / 13, ly = hz - 120 + Math.sin(i * .9) * 20 + Math.sin(t + i) * 3; x.fillStyle = ['#ffd166', '#ff2e88', '#2ad1c9'][i % 3]; x.shadowColor = x.fillStyle; x.shadowBlur = 18; x.beginPath(); x.arc(lx, ly, 5, 0, 7); x.fill(); } x.shadowBlur = 0; x.strokeStyle = 'rgba(0,0,0,.6)'; x.lineWidth = 1; x.beginPath(); for (let i = 0; i < 14; i++) x.lineTo(W * i / 13, hz - 124 + Math.sin(i * .9) * 20); x.stroke(); }
  crowd(t, col) { const x = this.x, W = this.w, H = this.h, r = rng(41); x.fillStyle = col; for (let i = 0; i < 70; i++) { const px = r() * W, sc = .6 + r() * .8, bob = Math.abs(Math.sin(t * 3 + i)) * 6 * sc, y = H - 40 * sc - bob + r() * 30; x.beginPath(); x.arc(px, y, 12 * sc, 0, 7); x.fill(); x.fillRect(px - 18 * sc, y + 10 * sc, 36 * sc, 80); if (r() < .15) { x.fillRect(px + 10 * sc, y - 30 * sc - bob, 5 * sc, 30 * sc); } } }
  neon(text, col, cx, cy, t) {
    const x = this.x; const on = Math.sin(t * 13) > -.92 && !(Math.sin(t * 1.7) > .985);
    x.save(); x.font = `700 ${Math.max(24, Math.min(this.w * .055, 64))}px Monoton, "Big Shoulders Display", sans-serif`;
    x.textAlign = 'center'; x.fillStyle = on ? col : 'rgba(80,60,90,.6)'; x.shadowColor = col; x.shadowBlur = on ? 26 : 0;
    x.fillText(text, cx, cy); x.shadowBlur = on ? 8 : 0; x.fillText(text, cx, cy); x.restore();
  }
  searchlights(hz, t) {
    const x = this.x, W = this.w, H = this.h;
    for (let i = 0; i < 2; i++) {
      const ox = i ? W * 1.1 : -W * .1, oy = hz + 20; const a = (i ? Math.PI : 0) + (i ? 1 : -1) * (.25 + Math.sin(t * .35 + i * 2) * .22);
      x.save(); x.translate(ox, oy); x.rotate(a);
      const g = x.createLinearGradient(0, 0, W, 0); g.addColorStop(0, 'rgba(230,240,255,.35)'); g.addColorStop(1, 'rgba(230,240,255,0)');
      x.fillStyle = g; x.beginPath(); x.moveTo(0, 0); x.lineTo(W * 1.2, -70); x.lineTo(W * 1.2, 70); x.fill(); x.restore();
    }
  }
  lasers(t) { const x = this.x, W = this.w, H = this.h; x.save(); x.globalCompositeOperation = 'lighter'; for (let i = 0; i < 6; i++) { const a = Math.sin(t * .9 + i) * .8 - Math.PI / 2; x.strokeStyle = ['rgba(255,46,136,.5)', 'rgba(42,209,201,.5)', 'rgba(255,209,102,.4)'][i % 3]; x.lineWidth = 2; x.beginPath(); x.moveTo(W * (.2 + i * .12), H * .95); x.lineTo(W * (.2 + i * .12) + Math.cos(a) * H * 1.4, H * .95 + Math.sin(a) * H * 1.4); x.stroke(); } x.restore(); }
  headlights(hz, t) { const x = this.x, W = this.w; const k = Math.min(1, (t % 12) / 6); for (let i = 0; i < 3; i++) { const cx = W * (.2 + i * .1) + k * 40; const g = x.createRadialGradient(cx, hz + 10, 2, cx, hz + 10, 140); g.addColorStop(0, `rgba(255,250,220,${.8 * k})`); g.addColorStop(1, 'rgba(255,250,220,0)'); x.fillStyle = g; x.fillRect(cx - 140, hz - 130, 280, 280); } }
  flareGlow(t) { const x = this.x, W = this.w, H = this.h; const k = (t % 6) / 6; const cx = W * .3 + k * W * .3, cy = H * .5 - Math.sin(k * Math.PI) * H * .35; const g = x.createRadialGradient(cx, cy, 2, cx, cy, 220); g.addColorStop(0, 'rgba(255,90,160,.9)'); g.addColorStop(.1, 'rgba(255,60,140,.4)'); g.addColorStop(1, 'rgba(255,60,140,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H); }
  drone(t) { const x = this.x, W = this.w, H = this.h; const cx = W * .5 + Math.sin(t * .6) * W * .2, cy = H * .25 + Math.sin(t * 1.3) * 10; x.fillStyle = '#0a0612'; x.fillRect(cx - 16, cy - 3, 32, 6); x.fillRect(cx - 24, cy - 6, 10, 2); x.fillRect(cx + 14, cy - 6, 10, 2); x.fillStyle = Math.sin(t * 8) > 0 ? '#ff3d3d' : '#3dff8a'; x.beginPath(); x.arc(cx, cy + 4, 2, 0, 7); x.fill(); }
  fire(hz, t) {
    const x = this.x, W = this.w, H = this.h, r = rng(Math.floor(t * 20));
    x.save(); x.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 90; i++) { const k = ((i * 0.137 + t * .5) % 1); const px = W * (.2 + (i % 13) / 13 * .6) + Math.sin(t * 3 + i) * 12; const py = H * .85 - k * H * .55; const rr = (1 - k) * 34 + 4; x.fillStyle = `rgba(255,${120 + 100 * (1 - k)},40,${.22 * (1 - k)})`; x.beginPath(); x.arc(px, py, rr, 0, 7); x.fill(); }
    x.restore();
    const g = x.createLinearGradient(0, H * .3, 0, H); g.addColorStop(0, 'rgba(255,90,30,0)'); g.addColorStop(1, 'rgba(255,90,30,.35)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  }
  fireflies(t) { const x = this.x, W = this.w, H = this.h, r = rng(3); for (let i = 0; i < 30; i++) { const px = r() * W + Math.sin(t * .5 + i) * 30, py = H * (.4 + r() * .45) + Math.cos(t * .7 + i) * 20; const a = .5 + .5 * Math.sin(t * 2 + i * 3); x.fillStyle = `rgba(220,255,140,${a})`; x.shadowColor = '#dcff8c'; x.shadowBlur = 10; x.beginPath(); x.arc(px, py, 2, 0, 7); x.fill(); } x.shadowBlur = 0; }
  fog(hz, t) { const x = this.x, W = this.w; for (let i = 0; i < 5; i++) { const y = hz - 10 + i * 26; const g = x.createLinearGradient(0, y - 30, 0, y + 30); g.addColorStop(0, 'rgba(200,190,230,0)'); g.addColorStop(.5, 'rgba(200,190,230,.12)'); g.addColorStop(1, 'rgba(200,190,230,0)'); x.fillStyle = g; x.fillRect(0, y - 30, W, 60); } }
  rain(t) { const x = this.x, W = this.w, H = this.h, r = rng(9); x.strokeStyle = 'rgba(190,200,255,.35)'; x.lineWidth = 1; x.beginPath(); for (let i = 0; i < 180; i++) { const px = (r() * W + t * 60) % W, py = (r() * H + t * (600 + r() * 300)) % H; x.moveTo(px, py); x.lineTo(px - 4, py + 16); } x.stroke(); }
  rail() { const x = this.x, W = this.w, H = this.h; x.fillStyle = '#07040c'; x.fillRect(0, H * .86, W, 8); for (let i = 0; i < W; i += 26) x.fillRect(i, H * .86, 4, H * .14); }
  carframe(t) { const x = this.x, W = this.w, H = this.h; x.fillStyle = '#030206'; x.fillRect(0, 0, W, H * .08); x.fillRect(0, H * .8, W, H * .2); x.fillRect(0, 0, W * .04, H); x.fillRect(W * .96, 0, W * .04, H); x.beginPath(); x.moveTo(W * .5, H * .08); x.lineTo(W * .53, H * .8); x.lineTo(W * .47, H * .8); x.fill(); x.fillStyle = '#ff8a3d'; x.shadowColor = '#ff8a3d'; x.shadowBlur = 10; x.fillRect(W * .3, H * .84, 60, 4); x.fillRect(W * .6, H * .84, 40, 4); x.shadowBlur = 0; x.fillStyle = 'rgba(20,16,30,.9)'; x.fillRect(W * .42, H * .02, W * .16, H * .05); }

  // ---------- interiors
  interior(p, t, drift) {
    const x = this.x, W = this.w, H = this.h, fl = H * .74;
    const g = x.createLinearGradient(0, 0, 0, fl); g.addColorStop(0, p.wall[1]); g.addColorStop(.5, p.wall[0]); g.addColorStop(1, p.wall[1]);
    x.fillStyle = g; x.fillRect(0, 0, W, fl);
    const fg = x.createLinearGradient(0, fl, 0, H); fg.addColorStop(0, shade(p.wall[1], -.2)); fg.addColorStop(1, '#030205'); x.fillStyle = fg; x.fillRect(0, fl, W, H - fl);
    // window
    if (p.win) {
      const wx = W * .58 + drift * .3, wy = H * .14, ww = Math.min(W * .3, 380), wh = H * .36;
      const s = SKY[p.win]; const sg = x.createLinearGradient(0, wy, 0, wy + wh); s.s.forEach((c, i) => sg.addColorStop(i / (s.s.length - 1), c));
      x.fillStyle = sg; x.fillRect(wx, wy, ww, wh);
      // mini skyline in window
      const r = rng(77); x.fillStyle = 'rgba(10,6,20,.85)'; for (let px = wx; px < wx + ww; px += 14 + r() * 20) { const bh = wh * (.2 + r() * .5); x.fillRect(px, wy + wh - bh, 12 + r() * 14, bh); }
      if (p.blinds) { x.fillStyle = 'rgba(20,14,10,.55)'; for (let i = 0; i < 12; i++) x.fillRect(wx, wy + i * wh / 12, ww, wh / 24 + Math.sin(t * .6) * 1.5); }
      x.strokeStyle = '#120c10'; x.lineWidth = 8; x.strokeRect(wx, wy, ww, wh); x.lineWidth = 4; x.beginPath(); x.moveTo(wx + ww / 2, wy); x.lineTo(wx + ww / 2, wy + wh); x.stroke();
      // light shaft
      if (p.win !== 'night') { x.save(); x.globalCompositeOperation = 'lighter'; const lg = x.createLinearGradient(wx, wy, wx - W * .2, fl + 40); lg.addColorStop(0, 'rgba(255,230,190,.18)'); lg.addColorStop(1, 'rgba(255,230,190,0)'); x.fillStyle = lg; x.beginPath(); x.moveTo(wx, wy); x.lineTo(wx + ww, wy); x.lineTo(wx + ww - W * .25, fl + 60); x.lineTo(wx - W * .25, fl + 60); x.fill(); if (p.blinds) { x.globalCompositeOperation = 'source-over'; x.fillStyle = 'rgba(0,0,0,.12)'; for (let i = 0; i < 12; i++) { const k = i / 12; x.fillRect(wx - W * .25 * k - 40, fl - 40 + k * 100, ww, 6); } } x.restore(); }
    }
    // lamp glow
    const lx = W * .25, ly = H * .1; const lg = x.createRadialGradient(lx, ly, 4, lx, ly, Math.max(W, H) * .6);
    lg.addColorStop(0, hexA(p.lamp, .45)); lg.addColorStop(1, hexA(p.lamp, 0)); x.fillStyle = lg; x.fillRect(0, 0, W, H);
    if (p.tube) { const on = Math.sin(t * 17) > -.95; x.fillStyle = on ? p.lamp : '#555'; x.shadowColor = p.lamp; x.shadowBlur = on ? 30 : 0; x.fillRect(W * .15, H * .04, W * .25, 6); x.shadowBlur = 0; }
    else { x.fillStyle = '#100a08'; x.fillRect(lx - 1, 0, 2, ly - 16); x.fillStyle = p.lamp; x.shadowColor = p.lamp; x.shadowBlur = 30; x.beginPath(); x.arc(lx, ly, 10, 0, 7); x.fill(); x.shadowBlur = 0; }
    if (p.fan) { x.save(); x.translate(W * .45, H * .06); x.fillStyle = '#120c0a'; x.fillRect(-2, -H * .06, 4, H * .06); for (let i = 0; i < 4; i++) { x.save(); x.scale(1, .22); x.rotate(t * 3 + i * Math.PI / 2); x.fillRect(0, -8, 110, 16); x.restore(); } x.restore(); }
    if (p.neon) this.neon(p.neon, p.nc, W * .3, H * .36, t);
    if (p.door) { x.fillStyle = '#16120e'; x.fillRect(W * .04, H * .12, W * .3, fl - H * .12); x.strokeStyle = '#2a2219'; x.lineWidth = 3; for (let i = 0; i < 9; i++) { x.beginPath(); x.moveTo(W * .04, H * .12 + i * (fl - H * .12) / 9); x.lineTo(W * .34, H * .12 + i * (fl - H * .12) / 9); x.stroke(); } }
    if (p.tools) { x.fillStyle = '#0e0a08'; for (let i = 0; i < 8; i++) x.fillRect(W * (.4 + i * .02), H * .5, 6, 30 + (i % 3) * 14); }
    if (p.bed) { x.fillStyle = '#3a1f2a'; x.fillRect(W * .05, fl - 30, W * .45, 70); x.fillStyle = '#e8d8c8'; x.fillRect(W * .05, fl - 40, W * .1, 22); }
    if (p.mess) { const r = rng(4); for (let i = 0; i < 20; i++) { x.fillStyle = ['#e8d8c8', '#2a1a14', '#7a2a2a', '#d8c070'][i % 4]; x.save(); x.translate(r() * W, fl + r() * (H - fl) * .6); x.rotate(r() * 3); x.fillRect(-15, -5, 30 + r() * 30, 10 + r() * 10); x.restore(); } }
    if (p.mirror) { x.fillStyle = 'rgba(200,240,240,.35)'; x.fillRect(W * .08, H * .15, W * .4, H * .3); x.strokeStyle = '#d8b870'; x.lineWidth = 6; x.strokeRect(W * .08, H * .15, W * .4, H * .3); }
    if (p.pole) { const px = W * .52; x.fillStyle = '#fff'; x.fillRect(px, H * .2, 18, H * .25); x.save(); x.beginPath(); x.rect(px, H * .2, 18, H * .25); x.clip(); x.fillStyle = '#e0344a'; for (let i = -6; i < 12; i++) { x.save(); x.translate(px, H * .2 + i * 22 + (t * 30) % 22); x.rotate(-.5); x.fillRect(-10, 0, 50, 6); x.restore(); } x.fillStyle = '#2a50e0'; for (let i = -6; i < 12; i++) { x.save(); x.translate(px, H * .2 + i * 22 + 11 + (t * 30) % 22); x.rotate(-.5); x.fillRect(-10, 0, 50, 4); x.restore(); } x.restore(); }
    if (p.counter) { x.fillStyle = shade(p.wall[0], -.4); x.fillRect(0, fl - 50, W, 50); x.fillStyle = '#d8d0c0'; x.fillRect(0, fl - 54, W, 6); }
    if (p.table) { x.fillStyle = '#1a1210'; x.beginPath(); x.ellipse(W * .5, fl + 30, W * .3, 30, 0, 0, 7); x.fill(); x.fillStyle = p.wall === P.backroom.i.wall ? '#1f5a3a' : '#2a1a14'; x.beginPath(); x.ellipse(W * .5, fl + 26, W * .28, 24, 0, 0, 7); x.fill(); }
    if (p.books) { const r = rng(12); for (let s = 0; s < 4; s++) for (let px = W * .04; px < W * .32; px += 8 + r() * 6) { x.fillStyle = ['#5a1a1a', '#1a3a2a', '#2a2a5a', '#6a5a2a'][Math.floor(r() * 4)]; x.fillRect(px, H * (.12 + s * .14), 7, H * .11); } }
    if (p.crates) this.crates(fl);
    if (p.dryers) { for (let i = 0; i < 4; i++) { const dx = W * (.05 + i * .12); x.fillStyle = '#d8dde2'; x.fillRect(dx, fl - 110, W * .1, 110); x.fillStyle = '#20262c'; x.beginPath(); x.arc(dx + W * .05, fl - 55, 30, 0, 7); x.fill(); x.fillStyle = `rgba(150,190,220,${.4 + .2 * Math.sin(t * 6 + i)})`; x.beginPath(); x.arc(dx + W * .05, fl - 55, 24, 0, 7); x.fill(); } }
    if (p.columns) { for (let i = 0; i < 5; i++) { const px = W * (.08 + i * .21); const cg = x.createLinearGradient(px, 0, px + 40, 0); cg.addColorStop(0, '#fffaf0'); cg.addColorStop(1, '#8a7a5a'); x.fillStyle = cg; x.fillRect(px, 0, 40, fl); } }
    if (p.lasers) this.lasers(t);
    if (p.crowd) this.crowd(t, '#06030c');
    if (p.smoke) { for (let i = 0; i < 8; i++) { const sx = (i * 180 + t * 14) % (W + 300) - 150; x.fillStyle = 'rgba(200,190,210,.06)'; x.beginPath(); x.ellipse(sx, H * .45 + Math.sin(t * .3 + i) * 30, 220, 50, 0, 0, 7); x.fill(); } }
    if (p.tvglow) { const a = .15 + .1 * Math.sin(t * 9) * Math.sin(t * 3.3); x.fillStyle = `rgba(120,170,255,${a})`; x.fillRect(0, 0, W, H); }
    if (p.alarm) { const a = Math.max(0, Math.sin(t * 5)) * .22; x.fillStyle = `rgba(255,30,40,${a})`; x.fillRect(0, 0, W, H); }
    if (p.fire) this.fire(fl, t);
    if (p.bars) { x.fillStyle = '#101214'; for (let px = W * .02; px < W; px += W * .07) { const bg = x.createLinearGradient(px, 0, px + 14, 0); bg.addColorStop(0, '#3a3e44'); bg.addColorStop(.5, '#7a8088'); bg.addColorStop(1, '#202226'); x.fillStyle = bg; x.fillRect(px, 0, 14, H); } x.fillStyle = '#202226'; x.fillRect(0, H * .3, W, 12); }
  }
}

function hexA(h, a) { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; }
function shade(h, k) { const n = parseInt(h.slice(1), 16); const f = c => Math.max(0, Math.min(255, Math.round(c * (1 + k)))); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; }
export const BG_NAMES = Object.keys(P);
