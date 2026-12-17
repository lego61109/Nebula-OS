// Real-time 3D world for Salt & Neon. Every set, prop and character is built in code.
import * as THREE from 'three';
import { Water } from 'three/addons/objects/Water.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { CAST, PROTAGS } from './story.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const C = c => new THREE.Color(c);
const rand = (s => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296));
const lerp = (a, b, k) => a + (b - a) * k;

// ------------------------------------------------------------------ time of day
const TOD = {
  night:  { sky: ['#05030f', '#170a35', '#3d1550'], elev: 28, az: 40,  sun: '#8fa2ff', si: .9,  hs: '#3a2d7a', hg: '#0a0612', hi: .55, fog: '#130a26', fd: .012, water: '#071224', stars: 1, moon: 1, exp: 1.0, lit: .55 },
  dawn:   { sky: ['#1b2a5c', '#9c5a8c', '#ffb18a'], elev: 7,  az: -20, sun: '#ffb487', si: 2.2, hs: '#8f80c0', hg: '#3a2a3a', hi: .7,  fog: '#a3708e', fd: .008, water: '#2a3a5a', stars: .25, exp: 1.0, lit: .15 },
  day:    { sky: ['#1a6fd0', '#68b9ee', '#ffe5c2'], elev: 52, az: 30,  sun: '#fff1dc', si: 3.2, hs: '#a8d6ff', hg: '#b8a080', hi: 1.1, fog: '#bcdff2', fd: .0035, water: '#0b5a7a', stars: 0, exp: .95, lit: 0 },
  sunset: { sky: ['#260b45', '#b02a6a', '#ff7a3d', '#ffcf66'], elev: 4, az: 0, sun: '#ff9850', si: 2.8, hs: '#c06a9a', hg: '#3a1a2a', hi: .65, fog: '#b25a78', fd: .006, water: '#3a1a40', stars: .1, exp: 1.05, lit: .5 },
  dusk:   { sky: ['#0e0930', '#4a2276', '#ff5f8a'], elev: 1,  az: 10,  sun: '#ff7aa0', si: 1.1, hs: '#5a3a8a', hg: '#120a1a', hi: .6,  fog: '#3a2050', fd: .01, water: '#1a1030', stars: .6, exp: 1.0, lit: .85 },
};

// ------------------------------------------------------------------ set presets
const P = {
  title:            { o: 'sunset', water: 1, palms: 4, city: 'far', boats: 1, orbit: 1 },
  prison:           { i: { wall: '#5a6070', floor: 'tile', lamp: '#e8f1ff', win: 'day', bars: 1, tube: 1, table: 1 } },
  swamp_night:      { o: 'night', water: 1, mangrove: 1, search: 1, fog: 2, boat: 1 },
  inlet_night:      { o: 'night', water: 1, mangrove: 1, fog: 2, fireflies: 1, boat: 1, crates: 1 },
  channel_night:    { o: 'night', water: 1, mangrove: .5, search: 1, flare: 1, boat: 1 },
  shack_dawn:       { o: 'dawn', water: 1, mangrove: 1, shack: 1, dock: 1 },
  swamp_day:        { o: 'day', water: 1, mangrove: 1, shack: 1, boat: 1 },
  garage:           { i: { wall: '#6a5444', floor: 'concrete', lamp: '#ffd59a', win: 'day', door: 1, tools: 1, neon: 'OPEN', nc: '#ff3d7f', car: 1 } },
  garage_night:     { i: { wall: '#2f3644', floor: 'concrete', lamp: '#9ec7ff', win: 'night', door: 1, tools: 1, alarm: 1, car: 1 } },
  marina_day:       { o: 'day', water: 1, boats: 1, palms: 3, city: 'far', dock: 1, suv: 1 },
  marina_night:     { o: 'night', water: 1, boats: 1, dock: 1, headlights: 1, fog: 1 },
  marina_fire:      { o: 'night', water: 1, boats: 1, dock: 1, fire: 1, fog: 1, orbit: 1 },
  warehouse:        { i: { wall: '#3c424a', floor: 'concrete', lamp: '#ffe2a8', win: 'night', crates: 1, tube: 1, big: 1 } },
  warehouse_night:  { i: { wall: '#2a2c34', floor: 'concrete', lamp: '#ff7a3d', win: 'night', crates: 1, fire: 1, big: 1, alarm: 1 } },
  alley_night:      { o: 'night', city: 'near', rain: 1, neon: 'SHELL SHACK', nc: '#2ad1c9', wet: 1, alley: 1 },
  motel_night:      { i: { wall: '#4a2e52', floor: 'carpet', lamp: '#ffb36b', win: 'night', blinds: 1, neon: 'MOONRISE', nc: '#ff2e88', bed: 1 } },
  motel_day:        { i: { wall: '#8a7660', floor: 'carpet', lamp: '#fff0c8', win: 'day', blinds: 1, bed: 1 } },
  island_night:     { o: 'night', water: 1, palms: 4, search: 1, sand: 1, boat: 1 },
  gate_day:         { o: 'day', fence: 1, road: 1, car: 1, prisonwall: 1 },
  shack_day:        { i: { wall: '#7d6650', floor: 'wood', lamp: '#ffe9b8', win: 'day', blinds: 1, fan: 1, table: 1 } },
  shack_night:      { i: { wall: '#3a2e44', floor: 'wood', lamp: '#ffb070', win: 'night', blinds: 1, fan: 1, couch: 1 } },
  highway_day:      { o: 'day', road: 1, palms: 5, billboard: 1, car: 1 },
  apartment_trashed:{ i: { wall: '#6a5c50', floor: 'wood', lamp: '#fff1d0', win: 'day', blinds: 1, mess: 1, couch: 1 } },
  pier_sunset:      { o: 'sunset', water: 1, wheel: 1, crowd: 1, dock: 1, lanterns: 1 },
  car_night:        { o: 'night', city: 'far', rain: 1, car: 1, road: 1, overpass: 1 },
  jail:             { i: { wall: '#5c6456', floor: 'tile', lamp: '#e8ffe0', bars: 1, tube: 1, table: 1 } },
  apartment:        { i: { wall: '#9a8270', floor: 'wood', lamp: '#ffe6b8', win: 'day', blinds: 1, fan: 1, couch: 1 } },
  apartment_night:  { i: { wall: '#352a52', floor: 'wood', lamp: '#ff9a6b', win: 'night', blinds: 1, fan: 1, tvglow: 1, couch: 1 } },
  boardwalk_night:  { o: 'night', water: 1, palms: 4, neon: 'CORAL ROW', nc: '#ff2e88', crowd: 1, dock: 1, lanterns: 1 },
  barber:           { i: { wall: '#3a7070', floor: 'tile', lamp: '#fff7e0', win: 'day', mirror: 1, pole: 1, chairs: 1 } },
  clinic:           { i: { wall: '#cfe2dc', floor: 'tile', lamp: '#ffffff', win: 'night', tube: 1, neon: '24 HR', nc: '#2ad1c9', counter: 1 } },
  court_day:        { o: 'day', city: 'near', fence: 1, hoop: 1, palms: 3, court: 1 },
  diner:            { i: { wall: '#b8323d', floor: 'checker', lamp: '#fff0c0', win: 'dawn', neon: 'EAT', nc: '#7fd1ff', counter: 1, booth: 1 } },
  causeway_night:   { o: 'night', water: 1, city: 'far', road: 1, bridge: 1, car: 1 },
  balcony_day:      { o: 'day', water: 1, city: 'near', palms: 3, rail: 1, deck: 1 },
  backroom:         { i: { wall: '#3a1e44', floor: 'carpet', lamp: '#ffcf7a', table: 1, cardtable: 1, smoke: 1 } },
  estate_day:       { o: 'day', water: 1, palms: 6, mansion: 1, lawn: 1 },
  estate_dawn:      { o: 'dawn', water: 1, palms: 6, mansion: 1, lawn: 1, plume: 1 },
  kitchen:          { i: { wall: '#e8dcc4', floor: 'checker', lamp: '#fff4dc', win: 'day', counter: 1, table: 1 } },
  office:           { i: { wall: '#f0d6dc', floor: 'wood', lamp: '#ffffff', win: 'day', blinds: 1, table: 1, books: 1 } },
  rooftop_night:    { o: 'night', city: 'near', water: 1, rail: 1, deck: 1 },
  club:             { i: { wall: '#1c0834', floor: 'dance', lamp: '#ff2e88', lasers: 1, crowd: 1, neon: 'FLAMENCO', nc: '#ff2e88', big: 1, smoke: 1 } },
  bank_ext:         { o: 'day', city: 'near', bank: 1, palms: 3, road: 1, car: 1 },
  bank_int:         { i: { wall: '#c8b89a', floor: 'marble', lamp: '#fff2d0', columns: 1, smoke: 1, alarm: 1, big: 1, counter: 1 } },
  van_night:        { o: 'night', road: 1, city: 'far', van: 1 },
  beach_day:        { o: 'day', water: 1, sand: 1, palms: 5, umbrellas: 1 },
  beach_night:      { o: 'night', water: 1, sand: 1, palms: 3, city: 'far' },
  party_night:      { o: 'night', water: 1, mansion: 1, palms: 5, lasers: 1, crowd: 1, lanterns: 1, lawn: 1, pool: 1 },
  laundry:          { i: { wall: '#6a7a88', floor: 'tile', lamp: '#e8f4ff', dryers: 1, tube: 1 } },
  concert:          { o: 'night', stage: 1, lasers: 1, crowd: 1, fog: 1 },
  dock_night:       { o: 'night', water: 1, crates: 1, dock: 1, search: 1, drone: 1, containers: 1 },
  tent_night:       { o: 'night', tent: 1, lanterns: 1, palms: 3, lawn: 1 },
  airport_sunset:   { o: 'sunset', runway: 1, plane: 1 },
  runway_sunset:    { o: 'sunset', runway: 1, fence: 1, plane: 2 },
  study:            { i: { wall: '#4a2e1e', floor: 'wood', lamp: '#ffc070', win: 'night', blinds: 1, books: 1, table: 1 } },
  pier_night:       { o: 'night', water: 1, dock: 1, boathouse: 1, fog: 2 },
  bureau:           { i: { wall: '#34405e', floor: 'tile', lamp: '#dfe8ff', win: 'dawn', blinds: 1, tube: 1, table: 1 } },
  road_sunrise:     { o: 'dawn', road: 1, pines: 1, car: 1, orbit: 1 },
  split_dusk:       { o: 'dusk', road: 1, city: 'far', pines: 1, orbit: 1 },
};
export const BG_NAMES = Object.keys(P);

// ------------------------------------------------------------------ textures
function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
function noise(x, w, h, a, base) { const im = x.getImageData(0, 0, w, h); for (let i = 0; i < im.data.length; i += 4) { const n = (Math.random() - .5) * a; im.data[i] += n; im.data[i + 1] += n; im.data[i + 2] += n; } x.putImageData(im, 0, 0); }
const TEX = {};
function T(name) {
  if (TEX[name]) return TEX[name];
  const mk = {
    wood: () => canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#7a5434'; x.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) { x.fillStyle = `hsl(28,${35 + Math.random() * 15}%,${22 + Math.random() * 12}%)`; x.fillRect(0, i * 32, w, 31); x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(0, i * 32 + 31, w, 1); } for (let i = 0; i < 400; i++) { x.fillStyle = 'rgba(0,0,0,.08)'; x.fillRect(Math.random() * w, Math.random() * h, 20 + Math.random() * 60, 1); } }, [3, 3]),
    concrete: () => canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#7a7a78'; x.fillRect(0, 0, w, h); noise(x, w, h, 40); x.strokeStyle = 'rgba(0,0,0,.25)'; x.strokeRect(0, 0, w, h); for (let i = 0; i < 6; i++) { x.fillStyle = 'rgba(30,25,20,.12)'; x.beginPath(); x.arc(Math.random() * w, Math.random() * h, 10 + Math.random() * 30, 0, 7); x.fill(); } }, [4, 4]),
    tile: () => canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#d6d2c8'; x.fillRect(0, 0, w, h); x.strokeStyle = '#8a867c'; x.lineWidth = 3; for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(i * 64, 0); x.lineTo(i * 64, h); x.moveTo(0, i * 64); x.lineTo(w, i * 64); x.stroke(); } noise(x, w, h, 18); }, [5, 5]),
    checker: () => canvasTex(256, 256, (x, w, h) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.fillStyle = (i + j) % 2 ? '#1a1a1e' : '#efe8dc'; x.fillRect(i * 64, j * 64, 64, 64); } noise(x, w, h, 14); }, [5, 5]),
    carpet: () => canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#5a2838'; x.fillRect(0, 0, w, h); noise(x, w, h, 50); x.strokeStyle = 'rgba(255,200,120,.25)'; x.lineWidth = 4; for (let i = 0; i < 4; i++) { x.beginPath(); x.arc(64 + (i % 2) * 128, 64 + Math.floor(i / 2) * 128, 40, 0, 7); x.stroke(); } }, [4, 4]),
    marble: () => canvasTex(512, 512, (x, w, h) => { x.fillStyle = '#efe7da'; x.fillRect(0, 0, w, h); x.strokeStyle = 'rgba(120,100,80,.25)'; for (let i = 0; i < 30; i++) { x.lineWidth = Math.random() * 2; x.beginPath(); let px = Math.random() * w, py = 0; x.moveTo(px, py); while (py < h) { px += (Math.random() - .5) * 40; py += 20; x.lineTo(px, py); } x.stroke(); } x.strokeStyle = 'rgba(0,0,0,.2)'; x.strokeRect(0, 0, w, h); }, [3, 3]),
    dance: () => canvasTex(256, 256, (x, w, h) => { const cs = ['#ff2e88', '#2ad1c9', '#ffd166', '#7a3dff']; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.fillStyle = cs[(i * 3 + j) % 4]; x.fillRect(i * 64 + 2, j * 64 + 2, 60, 60); } }, [5, 5]),
    asphalt: () => canvasTex(256, 1024, (x, w, h) => { x.fillStyle = '#2a2830'; x.fillRect(0, 0, w, h); noise(x, w, h, 30); x.fillStyle = '#e8e2d0'; x.fillRect(8, 0, 6, h); x.fillRect(w - 14, 0, 6, h); x.fillStyle = '#ffd166'; for (let y = 0; y < h; y += 128) x.fillRect(w / 2 - 4, y, 8, 64); }, [1, 30]),
    runway: () => canvasTex(256, 1024, (x, w, h) => { x.fillStyle = '#34323a'; x.fillRect(0, 0, w, h); noise(x, w, h, 26); x.fillStyle = '#fff'; for (let y = 0; y < h; y += 160) x.fillRect(w / 2 - 3, y, 6, 90); x.fillRect(6, 0, 4, h); x.fillRect(w - 10, 0, 4, h); }, [1, 20]),
    sand: () => canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#e6c994'; x.fillRect(0, 0, w, h); noise(x, w, h, 30); }, [20, 20]),
    grass: () => canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#4f8a3a'; x.fillRect(0, 0, w, h); for (let i = 0; i < 3000; i++) { x.fillStyle = `hsl(${90 + Math.random() * 30},45%,${25 + Math.random() * 20}%)`; x.fillRect(Math.random() * w, Math.random() * h, 1, 3); } }, [30, 30]),
    court: () => canvasTex(512, 512, (x, w, h) => { x.fillStyle = '#2f6a8a'; x.fillRect(0, 0, w, h); x.fillStyle = '#c4553a'; x.fillRect(40, 40, w - 80, h - 80); x.strokeStyle = '#fff'; x.lineWidth = 5; x.strokeRect(40, 40, w - 80, h - 80); x.beginPath(); x.arc(w / 2, 40, 120, 0, Math.PI); x.stroke(); noise(x, w, h, 16); }),
    leaf: () => canvasTex(256, 64, (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = '#fff'; x.fillRect(0, h / 2 - 2, w, 4); for (let i = 0; i < 34; i++) { const px = 10 + i * 7, l = (h / 2 - 2) * Math.sin(Math.PI * (i / 34)) + 4; x.beginPath(); x.moveTo(px, h / 2); x.lineTo(px + 10, h / 2 - l); x.lineTo(px + 4, h / 2); x.lineTo(px + 10, h / 2 + l); x.fill(); } }),
    chain: () => canvasTex(64, 64, (x, w, h) => { x.clearRect(0, 0, w, h); x.strokeStyle = '#ddd'; x.lineWidth = 3; x.beginPath(); x.moveTo(0, h / 2); x.lineTo(w / 2, 0); x.lineTo(w, h / 2); x.lineTo(w / 2, h); x.closePath(); x.stroke(); }, [40, 6]),
    star: () => canvasTex(64, 64, (x, w, h) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,220,180,.6)'); g.addColorStop(1, 'rgba(255,200,150,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); }),
    smoke: () => canvasTex(128, 128, (x, w, h) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); }),
    blinds: () => canvasTex(16, 256, (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = '#e8e0d0'; for (let y = 0; y < h; y += 16) x.fillRect(0, y, w, 9); }, [1, 1]),
  }[name];
  return TEX[name] = mk();
}
function waterNormals() {
  const s = 256, d = new Uint8Array(s * s * 4);
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    let nx = 0, ny = 0;
    for (const [fx, fy, a] of [[3, 2, 1], [5, -4, .6], [-7, 6, .4], [11, 9, .25], [-13, 17, .15]]) { const ph = 2 * Math.PI * (fx * x + fy * y) / s; nx += a * fx * Math.cos(ph) * .05; ny += a * fy * Math.cos(ph) * .05; }
    const l = Math.hypot(nx, ny, 1), i = (y * s + x) * 4;
    d[i] = (nx / l * .5 + .5) * 255; d[i + 1] = (ny / l * .5 + .5) * 255; d[i + 2] = (1 / l * .5 + .5) * 255; d[i + 3] = 255;
  }
  const t = new THREE.DataTexture(d, s, s); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return t;
}
function textPlane(text, color, h = 1, font = '700 120px "Big Shoulders Display", Barlow, sans-serif') {
  const c = document.createElement('canvas'); const x = c.getContext('2d'); x.font = font; const w = Math.ceil(x.measureText(text).width) + 40;
  c.width = w; c.height = 160; x.font = font; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillText(text, 20, 84);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.MeshBasicMaterial({ map: t, transparent: true, color: C(color).multiplyScalar(3), toneMapped: false, depthWrite: false, side: THREE.DoubleSide });
  return new THREE.Mesh(new THREE.PlaneGeometry(h * w / 160, h), m);
}

// ------------------------------------------------------------------ materials
const M = (color, rough = .8, metal = 0, o = {}) => new THREE.MeshStandardMaterial({ color: C(color), roughness: rough, metalness: metal, ...o });
const glow = (color, k = 3) => new THREE.MeshBasicMaterial({ color: C(color).multiplyScalar(k), toneMapped: false });
function box(w, h, d, mat, x = 0, y = 0, z = 0, cast = true) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; return m; }
function cyl(rt, rb, h, mat, x = 0, y = 0, z = 0, seg = 16) { const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m; }

// window-grid shader for buildings
function buildingMat(color, lit) {
  const m = M(color, .7, .1);
  m.onBeforeCompile = sh => {
    sh.uniforms.uLit = { value: lit };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;')
      .replace('#include <project_vertex>', `#include <project_vertex>
      #ifdef USE_INSTANCING
        vWP = (modelMatrix * instanceMatrix * vec4(transformed,1.0)).xyz; vWN = normalize(mat3(modelMatrix * instanceMatrix) * objectNormal);
      #else
        vWP = (modelMatrix * vec4(transformed,1.0)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);
      #endif`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN; uniform float uLit;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { vec2 g = abs(vWN.x) > .5 ? vWP.zy : vWP.xy; vec2 sz = vec2(1.7, 2.4);
        vec2 cell = floor(g / sz); vec2 f = fract(g / sz);
        float win = step(.22,f.x)*step(f.x,.78)*step(.28,f.y)*step(f.y,.82) * (1.0 - step(.8, abs(vWN.y)));
        float h = fract(sin(dot(cell + floor(vWP.xz * .05) * 7.0, vec2(12.9898,78.233))) * 43758.5453);
        float on = step(1.0 - uLit, h);
        vec3 wc = mix(vec3(1.0,.76,.45), vec3(1.0,.35,.75), step(.93,h));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.12,.16,.22), win * .7);
        totalEmissiveRadiance += win * on * wc * 2.2; }`);
  };
  return m;
}

// ------------------------------------------------------------------ props
const Props = {
  palm(rnd, h = 7) {
    const g = new THREE.Group(); const lean = (rnd() - .5) * 1.6;
    const curve = new THREE.CatmullRomCurve3([V(0, 0, 0), V(lean * .2, h * .35, 0), V(lean * .6, h * .7, lean * .2), V(lean, h, lean * .3)]);
    const trunk = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, .2, 8), M('#6b5440', .95));
    trunk.castShadow = true; g.add(trunk);
    for (let i = 0; i < 14; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(.21, .035, 6, 12), M('#4a3a2c', 1)); const p = curve.getPoint(i / 14); r.position.copy(p); r.rotation.x = Math.PI / 2; g.add(r); }
    const crown = new THREE.Group(); crown.position.copy(curve.getPoint(1)); g.add(crown);
    const leafMat = M('#2f6a2a', .7, 0, { alphaMap: T('leaf'), alphaTest: .5, side: THREE.DoubleSide, transparent: false });
    for (let i = 0; i < 10; i++) {
      const geo = new THREE.PlaneGeometry(3.2, .9, 12, 1); const pos = geo.attributes.position;
      for (let k = 0; k < pos.count; k++) { const x = pos.getX(k) + 1.6; pos.setX(k, x); pos.setY(k, pos.getY(k) - .12 * x * x); }
      geo.computeVertexNormals();
      const leaf = new THREE.Mesh(geo, leafMat); leaf.castShadow = true;
      leaf.rotation.set(-Math.PI / 2 + (rnd() - .5) * .4, 0, 0); const holder = new THREE.Group(); holder.rotation.y = i / 10 * Math.PI * 2 + rnd() * .3; holder.rotation.z = .1 + rnd() * .3;
      holder.add(leaf); crown.add(holder);
    }
    for (let i = 0; i < 3; i++) { const co = new THREE.Mesh(new THREE.SphereGeometry(.16, 8, 8), M('#4a3a1c', .6)); co.position.set(Math.cos(i * 2) * .2, -.2, Math.sin(i * 2) * .2); crown.add(co); }
    g.userData.crown = crown; g.userData.ph = rnd() * 6;
    return g;
  },
  mangrove(rnd) {
    const g = new THREE.Group(); const mat = M('#1c2a1a', .9), rootMat = M('#2a2218', 1);
    for (let i = 0; i < 6; i++) { const c = new THREE.CatmullRomCurve3([V((rnd() - .5) * 2, -.3, (rnd() - .5) * 2), V((rnd() - .5) * .8, .8, (rnd() - .5) * .8), V(0, 2, 0)]); const r = new THREE.Mesh(new THREE.TubeGeometry(c, 10, .06, 5), rootMat); r.castShadow = true; g.add(r); }
    for (let i = 0; i < 7; i++) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(1 + rnd() * .8, 1), mat); b.position.set((rnd() - .5) * 2.4, 2.6 + rnd() * 1.4, (rnd() - .5) * 2.4); b.scale.y = .6; b.castShadow = true; g.add(b); }
    return g;
  },
  boat(color = '#e8e2d8') {
    const g = new THREE.Group(); const s = new THREE.Shape(); s.moveTo(-2.2, 0); s.lineTo(2.2, 0); s.quadraticCurveTo(3, .2, 3.2, .7); s.lineTo(-2.4, .7); s.lineTo(-2.2, 0);
    const hull = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 2, bevelEnabled: false }), M(color, .5)); hull.position.z = -1; hull.castShadow = true; g.add(hull);
    g.add(box(4.8, .08, 1.8, M('#8a6a48', .9), .3, .66, 0)); g.add(box(.6, .5, .5, M('#222', .4, .6), -1.8, .9, 0));
    return g;
  },
  sailboat(rnd) { const g = Props.boat(rnd() < .5 ? '#f2ece2' : '#2a4a6a'); const mast = cyl(.05, .05, 7, M('#ccc', .3, .7), .3, 4.2, 0); g.add(mast); return g; },
  dock(len = 14) { const g = new THREE.Group(); const wm = M('#6a4a32', .95); for (let i = 0; i < len; i++) g.add(box(.48, .1, 3.2, wm, -len / 4 + i * .5, .5, 0, false)); for (let i = 0; i < len / 2; i++) for (const z of [-1.5, 1.5]) g.add(cyl(.12, .12, 2.5, M('#3a2a1e', 1), -len / 4 + i, -.5, z, 8)); g.rotation.y = Math.PI / 2; return g; },
  shack() { const g = new THREE.Group(); const w = M('#5a4232', .95); g.add(box(5, 3, 4, w, 0, 2, 0)); const roof = new THREE.Mesh(new THREE.ConeGeometry(4, 1.6, 4), M('#3d2a1f', .9)); roof.position.y = 4.3; roof.rotation.y = Math.PI / 4; roof.castShadow = true; g.add(roof); g.add(box(1, .8, .05, glow('#ffc878', 2), 1.2, 2.3, 2.03)); for (let i = 0; i < 4; i++) g.add(cyl(.15, .15, 2, M('#2a1e14', 1), -2 + i * 1.3, -.2, 1.8, 6)); const l = new THREE.PointLight('#ffb870', 6, 12, 2); l.position.set(1.2, 2.3, 3); g.add(l); return g; },
  crate(rnd) { const s = .8 + rnd() * .6; const m = box(s, s, s, M('#7a5a38', .9), 0, s / 2, 0); m.rotation.y = rnd(); return m; },
  container(color) { const g = new THREE.Group(); const m = M(color, .6, .3); g.add(box(6, 2.6, 2.4, m, 0, 1.3, 0)); for (let i = 0; i < 12; i++) g.add(box(.06, 2.5, 2.42, M(color, .6, .3), -2.8 + i * .5, 1.3, 0)); return g; },
  car(color = '#c23a4a', lights = false) {
    const g = new THREE.Group(); const body = M(color, .25, .6, { envMapIntensity: 1 }); const glass = M('#0b0f18', .1, .9);
    g.add(box(4.4, .7, 1.9, body, 0, .65, 0)); g.add(box(2.4, .6, 1.7, glass, -.2, 1.25, 0)); g.add(box(2.3, .08, 1.72, body, -.2, 1.57, 0));
    for (const [x, z] of [[1.4, .95], [-1.4, .95], [1.4, -.95], [-1.4, -.95]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(.36, .36, .28, 16), M('#111', .8)); w.rotation.x = Math.PI / 2; w.position.set(x, .36, z); w.castShadow = true; g.add(w); }
    for (const z of [.65, -.65]) { g.add(box(.05, .14, .32, glow('#fff6d8', lights ? 4 : 1.2), 2.21, .78, z, false)); g.add(box(.05, .12, .3, glow('#ff2030', 2.5), -2.21, .8, z, false)); }
    if (lights) for (const z of [.6, -.6]) { const s = new THREE.SpotLight('#fff1d0', 60, 40, .45, .5, 1.5); s.position.set(2.3, .8, z); s.target.position.set(12, 0, z); g.add(s, s.target); }
    return g;
  },
  van() { const g = Props.car('#d8d8dc'); g.children[1].scale.set(1.5, 1.6, 1.1); g.children[1].position.set(-.4, 1.5, 0); g.children[2].position.y = 2; g.children[2].scale.x = 1.5; return g; },
  streetlight(on = true) { const g = new THREE.Group(); g.add(cyl(.07, .1, 6, M('#2a2a30', .5, .6), 0, 3, 0, 8)); g.add(box(1.4, .08, .08, M('#2a2a30', .5, .6), .6, 6, 0)); g.add(box(.5, .12, .3, glow('#ffd59a', on ? 4 : .5), 1.2, 5.92, 0, false)); return g; },
  building(rnd, lit, near) {
    const h = near ? 10 + rnd() * 40 : 15 + rnd() * 70, w = 6 + rnd() * 12, d = 6 + rnd() * 12;
    const hue = ['#3a3a4a', '#4a3f52', '#2e3a48', '#5a4a48', '#d8d0c0', '#e8e2d6', '#c8a890'][Math.floor(rnd() * 7)];
    const m = box(w, h, d, buildingMat(hue, lit), 0, h / 2, 0); m.castShadow = false;
    if (lit > .3 && rnd() < .3) { const s = box(w * .9, .25, .25, glow(rnd() < .5 ? '#ff2e88' : '#2ad1c9', 3), 0, h + .1, d / 2, false); m.add(s); s.position.y = h / 2 + .1; }
    return m;
  },
  ferris() {
    const g = new THREE.Group(); const sm = M('#e8e0f0', .4, .6); const wheel = new THREE.Group(); g.add(wheel);
    wheel.add(new THREE.Mesh(new THREE.TorusGeometry(9, .12, 6, 64), sm)); const t2 = new THREE.Mesh(new THREE.TorusGeometry(9, .12, 6, 64), sm); t2.position.z = 1; wheel.add(t2);
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; const sp = box(.08, 9, .08, sm, Math.cos(a) * 4.5, Math.sin(a) * 4.5, .5, false); sp.rotation.z = a - Math.PI / 2; wheel.add(sp); const b = new THREE.Mesh(new THREE.SphereGeometry(.2, 8, 8), glow(i % 2 ? '#ff2e88' : '#ffd166', 4)); b.position.set(Math.cos(a) * 9, Math.sin(a) * 9, .5); wheel.add(b); const cab = box(1, 1.1, 1, M(['#ff2e88', '#2ad1c9', '#ffd166'][i % 3], .6), Math.cos(a) * 9, Math.sin(a) * 9 - .8, .5); cab.userData.cab = 1; wheel.add(cab); }
    wheel.position.y = 10.5; for (const s of [-1, 1]) { const leg = box(.3, 12, .3, sm, s * 3, 5, .5); leg.rotation.z = s * .28; g.add(leg); }
    g.userData.wheel = wheel; return g;
  },
  mansion(lit) {
    const g = new THREE.Group(); const wm = M('#f4eee4', .7), rm = M('#c8593e', .8);
    g.add(box(26, 7, 10, wm, 0, 3.5, 0)); g.add(box(10, 4, 8, wm, 0, 9, 0));
    const roof = new THREE.Mesh(new THREE.ConeGeometry(16, 3, 4), rm); roof.scale.z = .45; roof.position.y = 8.5; roof.rotation.y = Math.PI / 4; roof.castShadow = true; g.add(roof);
    for (let i = 0; i < 8; i++) g.add(cyl(.35, .35, 6, wm, -10.5 + i * 3, 3, 5.4, 12));
    for (let i = 0; i < 9; i++) for (const y of [2, 5]) g.add(box(1.4, 1.8, .1, lit ? glow('#ffcc88', 2.2) : M('#5a8aa8', .1, .6), -11 + i * 2.75, y, 5.02, false));
    if (lit) { const l = new THREE.PointLight('#ffc888', 30, 30, 2); l.position.set(0, 4, 8); g.add(l); }
    return g;
  },
  bank() {
    const g = new THREE.Group(); const st = M('#efe4cf', .6); g.add(box(22, 12, 10, st, 0, 6, 0)); g.add(box(24, 1, 11, st, 0, .5, .4));
    for (let i = 0; i < 6; i++) g.add(cyl(.5, .55, 10, st, -8.5 + i * 3.4, 6, 5.6, 16));
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0, 13, 3, 3), st); ped.rotation.set(Math.PI / 2, 0, Math.PI); ped.scale.set(1, .5, 1); ped.position.set(0, 13, 5); g.add(ped);
    const sign = textPlane('BANCO MERIDIANO', '#2a2010', 1.2); sign.material.color = C('#3a2a10'); sign.material.toneMapped = true; sign.position.set(0, 11.3, 5.62); g.add(sign);
    g.add(box(3, 5, .2, M('#1a1a20', .3, .7), 0, 3, 5.1)); return g;
  },
  pine(rnd) { const g = new THREE.Group(); const h = 6 + rnd() * 6; g.add(cyl(.15, .25, h * .4, M('#4a3426', 1), 0, h * .2, 0, 6)); for (let i = 0; i < 4; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(h * .28 * (1 - i * .2), h * .35, 8), M('#1d3a2a', .9)); c.position.y = h * .35 + i * h * .17; c.castShadow = true; g.add(c); } return g; },
  tent() { const g = new THREE.Group(); const m = M('#f6f0e6', .8, 0, { side: THREE.DoubleSide }); const t = new THREE.Mesh(new THREE.ConeGeometry(9, 5, 4, 1, true), m); t.position.y = 6; t.rotation.y = Math.PI / 4; t.castShadow = true; g.add(t); for (const [x, z] of [[-6, -6], [6, -6], [-6, 6], [6, 6]]) g.add(cyl(.1, .1, 3.6, M('#ddd', .4, .6), x, 1.8, z, 6)); g.add(box(8, .9, 1.4, M('#ffffff', .6), 0, .45, -3)); const l = new THREE.PointLight('#ffd8a0', 25, 18, 2); l.position.set(0, 5, 0); g.add(l); return g; },
  hoop() { const g = new THREE.Group(); g.add(cyl(.12, .12, 4, M('#222', .5, .5), 0, 2, 0, 8)); g.add(box(1.8, 1.1, .06, M('#fff', .4), 0, 4, .4)); const r = new THREE.Mesh(new THREE.TorusGeometry(.23, .02, 6, 20), M('#ff5a2a', .4, .5)); r.rotation.x = Math.PI / 2; r.position.set(0, 3.6, .7); g.add(r); return g; },
  billboard() { const g = new THREE.Group(); g.add(cyl(.2, .2, 8, M('#333', .5, .5), 0, 4, 0, 8)); const t = canvasTex(1024, 384, (x, w, h) => { const gr = x.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#ff2e88'); gr.addColorStop(1, '#ff7a3d'); x.fillStyle = gr; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.font = '900 120px "Big Shoulders Display",sans-serif'; x.fillText('VISIT PORT SOLANO', 40, 170); x.fillStyle = '#ffd166'; x.font = '600 56px Barlow,sans-serif'; x.fillText('Life is better in neon', 44, 270); }); const b = new THREE.Mesh(new THREE.PlaneGeometry(10, 3.75), M('#fff', .6, 0, { map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: .35 })); b.position.y = 9.5; g.add(b); return g; },
  jet() { const g = new THREE.Group(); const w = M('#f4f4f6', .3, .4); const f = new THREE.Mesh(new THREE.CapsuleGeometry(1.1, 14, 8, 16), w); f.rotation.z = Math.PI / 2; f.castShadow = true; g.add(f); const wing = box(5, .2, 16, w, 0, -.2, 0); g.add(wing); g.add(box(2, .15, 6, w, -6.5, .4, 0)); const tail = box(2.4, 3.6, .2, M('#ff2e88', .4), -6.8, 2, 0); g.add(tail); for (let i = 0; i < 10; i++) g.add(box(.3, .3, .05, glow('#bfe6ff', 1.5), 4.5 - i * .9, .4, 1.08, false)); const b = new THREE.Mesh(new THREE.SphereGeometry(.15, 8, 8), glow('#ff2020', 5)); b.position.set(-7.8, 3.8, 0); g.add(b); g.userData.blink = b; return g; },
  lantern(col) { const m = new THREE.Mesh(new THREE.SphereGeometry(.18, 10, 10), glow(col, 3.5)); return m; },
  umbrella(col) { const g = new THREE.Group(); g.add(cyl(.04, .04, 2.6, M('#eee', .4), 0, 1.3, 0, 6)); const c = new THREE.Mesh(new THREE.ConeGeometry(1.6, .6, 12, 1, true), M(col, .7, 0, { side: THREE.DoubleSide })); c.position.y = 2.6; c.castShadow = true; g.add(c); return g; },
};

// ------------------------------------------------------------------ characters
const BUILD = { MARISOL: { f: 1 }, INES: { f: 1, w: 1.05 }, CALLA: { f: 1, h: .96 }, COUNSELOR: { f: 1 }, REALTOR: { f: 1 }, SCOUT: { f: 1 }, POCKET: { h: .76, w: .9 }, BENNY: { w: 1.18 }, AUGUSTIN: { w: 1.1 }, DUTCH: { w: 1.12 }, LYLE: { w: 1.08, h: .97 }, GUARD: { w: 1.15, h: 1.04 } };
function shadeHex(h, k) { const c = C(h); c.multiplyScalar(k); return c; }

class Actor {
  constructor(id) {
    const c = CAST[id], b = BUILD[id] || {}; this.id = id;
    const f = !!b.f, W = (b.w || 1) * (f ? .9 : 1), H = (b.h || 1) * (f ? .96 : 1);
    const skin = new THREE.MeshPhysicalMaterial({ color: C(c.skin), roughness: .52, sheen: .5, sheenColor: C('#ff8a70'), sheenRoughness: .6, clearcoat: .08, clearcoatRoughness: .6 }), cloth = new THREE.MeshPhysicalMaterial({ color: C(c.top), roughness: .9, sheen: 1, sheenColor: C(c.top).lerp(C('#ffffff'), .3), sheenRoughness: .7 }), pants = M(f && id !== 'CALLA' ? '#2a2f4a' : shadeHex(c.top, .45).getStyle() === '#000000' ? '#222' : '#262833', .9);
    const hair = M(c.hair, .75, 0), dark = M('#120c0a', .3), white = M('#f4f0ea', .3), shoe = M('#1a1614', .4, .1), lip = M(shadeHex(c.skin, .82).lerp(C('#b04a4a'), .2), .45);
    const root = this.root = new THREE.Group(); root.scale.setScalar(H);
    const cap = (r, l, mat) => { const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 6, 14), mat); m.castShadow = true; return m; };
    // legs
    this.legs = [];
    for (const s of [-1, 1]) {
      const hip = new THREE.Group(); hip.position.set(s * .1 * W, .95, 0); root.add(hip);
      const up = cap(.085 * W, .36, pants); up.position.y = -.2; hip.add(up);
      const knee = new THREE.Group(); knee.position.y = -.42; hip.add(knee);
      const lo = cap(.068 * W, .36, pants); lo.position.y = -.2; knee.add(lo);
      const ft = new THREE.Mesh(new THREE.BoxGeometry(.11, .08, .26), shoe); ft.position.set(0, -.45, .05); ft.castShadow = true; knee.add(ft);
      this.legs.push(hip);
    }
    // torso
    const spine = this.spine = new THREE.Group(); spine.position.y = .95; root.add(spine);
    const prof = (f ? [[0, .02], [.155, 0], [.165, .06], [.15, .14], [.118, .22], [.128, .3], [.15, .38], [.15, .44], [.14, .5], [.11, .55], [.05, .58], [0, .59]]
                     : [[0, .02], [.15, 0], [.155, .06], [.142, .14], [.135, .22], [.155, .32], [.175, .42], [.18, .48], [.16, .54], [.1, .58], [.05, .6], [0, .61]]).map(([r, y]) => new THREE.Vector2(r * W, y));
    const torso = this.chest = new THREE.Mesh(new THREE.LatheGeometry(prof, 28), cloth); torso.scale.z = .62; torso.castShadow = true; spine.add(torso);
    const belt = new THREE.Mesh(new THREE.LatheGeometry(prof.slice(0, 4), 28), pants); belt.scale.set(1.01, 1, .63); spine.add(belt);
    for (const s2 of [-1, 1]) { const sh2 = new THREE.Mesh(new THREE.SphereGeometry(.068 * W, 14, 10), cloth); sh2.position.set(s2 * .175 * W, .5, 0); sh2.scale.set(1, .85, .9); spine.add(sh2); }
    const neck = cyl(.052, .06, .12, skin, 0, .62, 0, 12); spine.add(neck);
    // head
    const head = this.head = new THREE.Group(); head.position.y = .665; head.scale.setScalar(1.1); spine.add(head);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(.112, 24, 20), skin); skull.scale.set(.9, 1.1, .98); skull.position.y = .1; skull.castShadow = true; head.add(skull);
    const jaw = new THREE.Mesh(new THREE.SphereGeometry(.085, 20, 14), skin); jaw.scale.set(f ? .92 : 1.02, .8, .95); jaw.position.set(0, .035, .02); head.add(jaw);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(.02, 12, 10), skin); nose.scale.set(.8, 1.5, 1.1); nose.position.set(0, .085, .1); nose.rotation.x = -.35; head.add(nose); const tip = new THREE.Mesh(new THREE.SphereGeometry(.014, 10, 8), skin); tip.position.set(0, .071, .113); head.add(tip);
    for (const s of [-1, 1]) { const ear = new THREE.Mesh(new THREE.SphereGeometry(.024, 10, 8), skin); ear.scale.set(.5, 1, .8); ear.position.set(s * .1, .1, 0); head.add(ear); }
    this.eyes = [];
    for (const s of [-1, 1]) {
      const eg = new THREE.Group(); eg.position.set(s * .038, .115, .092); head.add(eg);
      const ew = new THREE.Mesh(new THREE.SphereGeometry(.018, 16, 12), white); ew.scale.set(1.1, .8, .6); eg.add(ew);
      const ir = new THREE.Mesh(new THREE.SphereGeometry(.0095, 12, 10), M(id === 'DUTCH' || id === 'REALTOR' ? '#3a6a9a' : '#4a2c18', .3)); ir.position.z = .0085; ir.scale.z = .5; eg.add(ir);
      const pu = new THREE.Mesh(new THREE.SphereGeometry(.0045, 8, 6), dark); pu.position.z = .0125; eg.add(pu);
      const lid = new THREE.Mesh(new THREE.SphereGeometry(.0195, 14, 8, 0, Math.PI * 2, 0, Math.PI * .42), skin); lid.scale.set(1.12, .85, .7); eg.add(lid);
      this.eyes.push(eg);
      const brow = box(.046, .012, .014, hair, s * .04, .142, .098, false); brow.rotation.z = -s * .12; head.add(brow);
    }
    this.mouth = box(.032, .005, .01, M('#3a1414', .6), 0, .047, .098, false); head.add(this.mouth);
    const lipU = new THREE.Mesh(new THREE.CapsuleGeometry(.006, .03, 4, 8), lip); lipU.rotation.z = Math.PI / 2; lipU.position.set(0, .053, .099); head.add(lipU); this.lipL = lipU.clone(); this.lipL.position.y = .041; head.add(this.lipL);

    this.buildHair(c, hair, head, f);
    this.buildExtras(c, head, spine, hair);
    // arms
    this.arms = [];
    for (const s of [-1, 1]) {
      const sh = new THREE.Group(); sh.position.set(s * .19 * W, .5, 0); spine.add(sh);
      const ua = cap(.05 * W, .24, cloth); ua.position.y = -.15; sh.add(ua);
      const el = new THREE.Group(); el.position.y = -.3; sh.add(el);
      const fa = cap(.042, .22, skin); fa.position.y = -.14; el.add(fa);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(.045, 10, 8), skin); hand.scale.set(.75, 1.1, .5); hand.position.y = -.31; el.add(hand);
      this.arms.push({ sh, el, s });
    }
    root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    this.t = Math.random() * 10; this.blinkAt = 1 + Math.random() * 3; this.talking = false; this.gest = 0; this.gestT = 0; this.look = null; this.phone = false; this.yaw = 0;
  }
  buildHair(c, hair, head, f) {
    const capGeo = new THREE.SphereGeometry(.122, 24, 14, 0, Math.PI * 2, 0, Math.PI * .56);
    const add = (geo, x, y, z, sx = 1, sy = 1, sz = 1) => { const m = new THREE.Mesh(geo, hair); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; if (geo === capGeo) { m.rotation.x = -.42; m.position.y += .015; m.position.z -= .012; } head.add(m); return m; };
    switch (c.style) {
      case 'crop': add(capGeo, 0, .12, -.005, .93, .9, 1.02); break;
      case 'slick': add(capGeo, 0, .12, -.01, .95, .95, 1.06); break;
      case 'long': add(capGeo, 0, .11, 0, .96, 1.02, 1.04); add(new THREE.CapsuleGeometry(.1, .22, 6, 12), 0, -.05, -.05, 1.1, 1, .55); for (const s of [-1, 1]) add(new THREE.CapsuleGeometry(.03, .18, 4, 8), s * .095, .0, .02); break;
      case 'messy': add(capGeo, 0, .12, 0, .97, 1, 1.03); if (!(c.extra || []).includes('cap')) for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; const sp = add(new THREE.ConeGeometry(.03, .08, 5), Math.cos(a) * .07, .21, Math.sin(a) * .07); sp.rotation.set(Math.sin(a) * .7, 0, -Math.cos(a) * .7); } break;
      case 'curls': for (let i = 0; i < 30; i++) { const a = Math.PI + (Math.random() - .5) * Math.PI * 1.5, e = Math.random() * 1.2; if (Math.sin(a) > 0 && e < .9) continue; add(new THREE.SphereGeometry(.045, 8, 6), Math.cos(a) * .11 * Math.cos(e) * 1.1, .12 + Math.sin(e) * .1 - (e < .2 ? .06 : 0), Math.sin(a) * .11 * Math.cos(e) - .015); } break;
      case 'bun': add(capGeo, 0, .12, 0, .94, .92, 1.02); add(new THREE.SphereGeometry(.055, 14, 10), 0, .2, -.09); break;
      case 'braids': add(capGeo, 0, .12, 0, .95, .94, 1.03); for (const s of [-1, 1]) add(new THREE.CapsuleGeometry(.025, .34, 4, 8), s * .07, -.1, -.07); break;
      case 'mohawk': add(new THREE.BoxGeometry(.03, .09, .22), 0, .24, -.01); add(capGeo, 0, .12, 0, .92, .88, 1).material = M(shadeHex(c.hair, .6).getStyle(), .9); break;
    }
  }
  buildExtras(c, head, spine, hair) {
    const ex = c.extra || [];
    const gold = M('#e8b84a', .25, .9), frame = M('#141414', .3, .3);
    if (ex.includes('cap')) { const cp = new THREE.Mesh(new THREE.SphereGeometry(.125, 20, 12, 0, Math.PI * 2, 0, Math.PI * .5), M(c.col, .7)); cp.position.y = .13; head.add(cp); const br = box(.17, .012, .12, M(c.col, .7), 0, .145, .13, false); br.rotation.x = .1; head.add(br); }
    if (ex.includes('glasses')) for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(.024, .004, 6, 16), frame); r.position.set(s * .038, .115, .108); head.add(r); if (s > 0) head.add(box(.03, .004, .004, frame, 0, .118, .11, false)); }
    if (ex.includes('hoops')) for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(.018, .003, 6, 16), gold); r.position.set(s * .104, .055, 0); r.rotation.y = Math.PI / 2; head.add(r); }
    if (ex.includes('pearls')) { const p = new THREE.Mesh(new THREE.TorusGeometry(.075, .01, 6, 24), M('#fff8ee', .2, .1)); p.rotation.x = Math.PI / 2 - .25; p.position.set(0, .6, .02); spine.add(p); }
    if (ex.includes('tie')) { const t = box(.045, .26, .01, M(c.col, .5), 0, .38, .11, false); spine.add(t); }
    if (ex.includes('beard')) { const b = new THREE.Mesh(new THREE.SphereGeometry(.088, 18, 12, 0, Math.PI * 2, Math.PI * .45, Math.PI * .55), hair); b.position.set(0, .06, .022); b.scale.set(1.08, 1, 1.05); head.add(b); }
    if (false && ex.includes('stubble')) { const b = new THREE.Mesh(new THREE.SphereGeometry(.087, 18, 12, 0, Math.PI * 2, Math.PI * .5, Math.PI * .5), M(c.hair, .9, 0, { transparent: true, opacity: .18, depthWrite: false })); b.position.set(0, .06, .021); b.scale.set(1.05, 1, 1.03); head.add(b); }
    if (ex.includes('scar')) { const s = box(.004, .05, .004, M('#9a4a4a', .6), .05, .1, .1, false); s.rotation.z = .4; head.add(s); }
  }
  update(dt, world) {
    const t = this.t += dt;
    // breathing + idle sway
    this.chest.scale.x = 1 + Math.sin(t * 1.6) * .012;
    this.spine.rotation.z = Math.sin(t * .5) * .015; this.root.position.y = this.baseY || 0;
    this.legs[0].rotation.z = Math.sin(t * .5) * .02; this.legs[1].rotation.z = Math.sin(t * .5) * .02;
    // look target
    let yaw = 0, pitch = 0;
    if (this.look) { const hp = new THREE.Vector3(); this.head.getWorldPosition(hp); const d = this.look.clone().sub(hp); const inv = new THREE.Quaternion(); this.root.getWorldQuaternion(inv).invert(); d.applyQuaternion(inv); yaw = Math.atan2(d.x, d.z); pitch = -Math.atan2(d.y, Math.hypot(d.x, d.z)); yaw = THREE.MathUtils.clamp(yaw, -1, 1); pitch = THREE.MathUtils.clamp(pitch, -.4, .4); }
    this.head.rotation.y = lerp(this.head.rotation.y, yaw * .7, dt * 4); this.spine.rotation.y = lerp(this.spine.rotation.y, yaw * .25, dt * 3);
    this.head.rotation.x = lerp(this.head.rotation.x, pitch + (this.talking ? Math.sin(t * 7) * .03 : 0), dt * 4);
    // blink
    this.blinkAt -= dt; const bl = this.blinkAt < 0 && this.blinkAt > -.12; if (this.blinkAt < -.12) this.blinkAt = 2 + Math.random() * 3.5;
    for (const e of this.eyes) e.scale.y = bl ? .1 : 1;
    // mouth
    const mo = this.talking ? .6 + Math.abs(Math.sin(t * 17) * Math.sin(t * 6.3)) * 4 : 1;
    this.mouth.scale.y = lerp(this.mouth.scale.y, mo, dt * 20); this.lipL.position.y = .041 - (this.mouth.scale.y - 1) * .0028;
    // arms: rest, gesture, phone
    if (this.talking && this.gestT <= 0 && Math.random() < dt * .8) { this.gest = Math.random() < .5 ? 0 : 1; this.gestT = 1.6; }
    this.gestT -= dt; const gk = this.gestT > 0 ? Math.sin(Math.min(1, (1.6 - this.gestT) / 1.6) * Math.PI) : 0;
    this.arms.forEach((a, i) => {
      let sx = .08 + Math.sin(t * 1.1 + i) * .02, sz = a.s * .1, ex = -.25;
      if (i === this.gest && gk > 0) { sx = lerp(sx, -.6, gk); sz = lerp(sz, a.s * .35, gk); ex = lerp(ex, -1.3, gk); }
      if (this.phone && i === 1) { sx = -.4; sz = .9; ex = -2.4; }
      a.sh.rotation.x = lerp(a.sh.rotation.x, sx, dt * 6); a.sh.rotation.z = lerp(a.sh.rotation.z, sz, dt * 6); a.el.rotation.x = lerp(a.el.rotation.x, ex, dt * 6);
    });
  }
  headPos() { const p = new THREE.Vector3(); this.head.getWorldPosition(p); p.y += .11 * this.root.scale.y; return p; }
}

// ------------------------------------------------------------------ world
export class World {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(devicePixelRatio, 1.75)); r.setSize(innerWidth, innerHeight);
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping;
    this.cam = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, .05, 2500);
    this.scene = new THREE.Scene();
    this.composer = new EffectComposer(r); this.composer.addPass(new RenderPass(this.scene, this.cam));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), .55, .6, .82); this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.normals = waterNormals();
    this.actors = {}; this.anim = []; this.shakeK = 0; this.qteOn = false; this.name = null; this.quality = 2;
    this.camPos = V(0, 2, 8); this.camLook = V(0, 1.4, 0); this.tPos = this.camPos.clone(); this.tLook = this.camLook.clone(); this.drift = V(0, 0, 0); this.shotT = 0;
    this.clock = new THREE.Clock(); this.frames = []; this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    addEventListener('resize', () => this.resize());
    const loop = () => { this.frame(); requestAnimationFrame(loop); }; requestAnimationFrame(loop);
  }
  resize() { this.r.setSize(innerWidth, innerHeight); this.composer.setSize(innerWidth, innerHeight); this.cam.aspect = innerWidth / innerHeight; this.cam.updateProjectionMatrix(); }
  setQuality(q) { this.quality = q; this.r.setPixelRatio(Math.min(devicePixelRatio, [.75, 1, 1.75][q])); this.r.shadowMap.enabled = q > 0; this.bloom.enabled = q > 0; this.resize(); if (this.name) { const n = this.name; this.name = null; this.build(n, this.lastCast || [], this.lastPov); } }

  // environment only (menus)
  set(name) { if (name === this.name && !this.cast?.length) return; this.build(name, [], null); this.orbit = true; }
  setScene(name, cast, pov) { this.build(name, cast, pov); this.orbit = false; this.establish(); }

  build(name, cast, pov) {
    if (!P[name]) name = 'title';
    this.name = name; this.lastCast = cast; this.lastPov = pov;
    const old = this.scene; old.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material && !o.material.userData?.keep) { (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose()); } });
    const s = this.scene = new THREE.Scene(); this.composer.passes[0].scene = s;
    this.anim = []; this.actors = {}; this.cast = []; this.sun = null; this.sunDir = null; this.floorY = 0; this.centre = null;
    const p = P[name]; const rnd = rand(name.length * 977 + name.charCodeAt(0));
    if (p.i) this.interior(p.i, rnd); else this.outdoor(p, rnd);
    // cinematic key/fill that follows the camera so faces always read
    const nightish = p.i ? .7 : { night: 1.6, dusk: 1.3, sunset: 1, dawn: .8, day: .35 }[p.o];
    this.key = new THREE.SpotLight('#ffe6d2', 14 * nightish, 14, .55, .9, 1.6); this.scene.add(this.key, this.key.target);
    this.rim = new THREE.PointLight(p.i ? p.i.lamp : TOD[p.o].sun, 3 * nightish, 8, 2); this.scene.add(this.rim);
    // actors
    this.stage(cast, pov);
    this.flash = 0;
  }

  // -------------------------------------------------- outdoor
  outdoor(p, rnd) {
    const s = this.scene, td = TOD[p.o]; const sunDir = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - td.elev), THREE.MathUtils.degToRad(180 + td.az));
    this.r.toneMappingExposure = td.exp;
    s.fog = new THREE.FogExp2(td.fog, td.fd * (p.fog ? 1 + p.fog * 1.4 : 1));
    // sky dome
    const sky = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { c0: { value: C(td.sky[0]) }, c1: { value: C(td.sky[1]) }, c2: { value: C(td.sky[2]) }, c3: { value: C(td.sky[3] || td.sky[2]) }, sd: { value: sunDir }, sc: { value: C(td.sun) }, moon: { value: td.moon ? 1 : 0 } },
      vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position.z = gl_Position.w; }',
      fragmentShader: `varying vec3 vD; uniform vec3 c0,c1,c2,c3,sd,sc; uniform float moon;
        void main(){ float y = clamp(vD.y, -0.1, 1.0); vec3 col = y < .02 ? c3 : y < .12 ? mix(c3, c2, (y-.02)/.1) : y < .4 ? mix(c2, c1, (y-.12)/.28) : mix(c1, c0, (y-.4)/.6);
          float d = max(dot(normalize(vD), normalize(sd)), 0.0);
          float disc = smoothstep(moon > .5 ? .9997 : .9993, moon > .5 ? .9999 : .9996, d);
          col += sc * (pow(d, 600.0) * .9 + pow(d, 24.0) * (moon > .5 ? .12 : .45) + pow(d, 4.0) * (moon > .5 ? 0.02 : .12));
          col = mix(col, moon > .5 ? vec3(1.6,1.5,1.7) : sc * 3.0, disc);
          if (vD.y < 0.0) col = mix(c3, col * .6, smoothstep(0.0,-.1,vD.y));
          gl_FragColor = vec4(col, 1.0); }`,
    }));
    s.add(sky);
    if (td.stars) { const g = new THREE.BufferGeometry(); const a = []; const r2 = rand(7); for (let i = 0; i < 2500; i++) { const th = r2() * Math.PI * 2, ph = Math.acos(r2() * .95); a.push(Math.sin(ph) * Math.cos(th) * 1200, Math.cos(ph) * 1200, Math.sin(ph) * Math.sin(th) * 1200); } g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); const st = new THREE.Points(g, new THREE.PointsMaterial({ size: 2.2, sizeAttenuation: false, color: C('#ffffff').multiplyScalar(1.4), transparent: true, opacity: td.stars, fog: false, map: T('star'), depthWrite: false, toneMapped: false })); s.add(st); this.anim.push(t => { st.material.opacity = td.stars * (.85 + Math.sin(t * 2) * .15); }); }
    // light
    const hemi = new THREE.HemisphereLight(td.hs, td.hg, td.hi); s.add(hemi);
    const sun = this.sun = new THREE.DirectionalLight(td.sun, td.si); this.sunDir = sunDir.clone(); sun.position.copy(sunDir).multiplyScalar(60); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, near: 1, far: 200 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .02;
    s.add(sun, sun.target);
    this.lit = td.lit;
    // ground / water
    if (p.water) {
      const w = new Water(new THREE.PlaneGeometry(4000, 4000), { textureWidth: this.quality > 1 ? 512 : 256, textureHeight: this.quality > 1 ? 512 : 256, waterNormals: this.normals, sunDirection: sunDir.clone(), sunColor: C(td.sun), waterColor: C(td.water), distortionScale: 2.2, fog: true });
      w.rotation.x = -Math.PI / 2; w.position.y = -.4; w.material.uniforms.size.value = 3; s.add(w); this.anim.push((t, dt) => { w.material.uniforms.time.value += dt * .6; });
    } else {
      const gtex = p.lawn ? T('grass') : null;
      const g = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), M(p.o === 'day' ? '#b8a27e' : p.o === 'night' ? '#1e1a24' : '#4a3a44', .95, 0, gtex ? { map: gtex } : {})); g.rotation.x = -Math.PI / 2; g.receiveShadow = true; s.add(g);
    }
    // stage floor under actors
    const floor = (mat, w = 14, d = 10) => { const f = box(w, .4, d, mat, 0, -.2, 0, false); s.add(f); return f; };
    if (p.sand) { const sd = new THREE.Mesh(new THREE.CircleGeometry(60, 48), M('#e3c590', 1, 0, { map: T('sand') })); sd.rotation.x = -Math.PI / 2; sd.position.y = -.02; sd.receiveShadow = true; s.add(sd); }
    else if (p.lawn) { const l = new THREE.Mesh(new THREE.CircleGeometry(70, 48), M('#5a8a40', .95, 0, { map: T('grass') })); l.rotation.x = -Math.PI / 2; l.position.set(0, -.02, -10); l.receiveShadow = true; s.add(l); if (p.pool) { const pool = new THREE.Mesh(new THREE.PlaneGeometry(10, 5), M('#2ad1e9', .05, .2, { emissive: '#1a8aaa', emissiveIntensity: .8 })); pool.rotation.x = -Math.PI / 2; pool.position.set(-8, .02, -6); s.add(pool); } }
    else if (p.court) { const c = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), M('#c4553a', .9, 0, { map: T('court') })); c.rotation.x = -Math.PI / 2; c.position.set(0, .01, -8); c.receiveShadow = true; s.add(c); }
    else if (p.deck) floor(M('#6a4a34', .9, 0, { map: T('wood') }), 16, 8);
    else if (p.water && (p.boat || p.dock || p.boats)) { if (p.boat && !p.dock) { const b = Props.boat('#5a6a5a'); b.scale.setScalar(1.4); b.position.set(0, -.9, 0); b.rotation.y = Math.PI / 2; s.add(b); this.anim.push(t => { b.position.y = -.9 + Math.sin(t * 1.1) * .06; b.rotation.z = Math.sin(t * .8) * .02; }); this.floorY = .05; } else { const d = Props.dock(20); d.position.set(0, -.55, 2); s.add(d); this.floorY = 0; } }
    else if (p.water) { floor(M('#6a4a34', .9, 0, { map: T('wood') }), 12, 8); }
    if (p.road) { const rd = new THREE.Mesh(new THREE.PlaneGeometry(12, 1200), M('#2a2830', .85, 0, { map: T('asphalt') })); rd.rotation.x = -Math.PI / 2; rd.rotation.z = Math.PI / 2 * (p.bridge ? 1 : 0); rd.position.set(0, .015, p.bridge ? 4 : -40); if (!p.bridge) rd.position.z = -600 + 6; rd.receiveShadow = true; s.add(rd); if (!p.bridge) { rd.position.set(5, .015, -590); } for (let i = 0; i < 10; i++) { const l = Props.streetlight(this.lit > .3); l.position.set(-2, 0, -i * 30 - 4); s.add(l); } }
    if (p.runway) { const rw = new THREE.Mesh(new THREE.PlaneGeometry(40, 1600), M('#34323a', .8, 0, { map: T('runway') })); rw.rotation.x = -Math.PI / 2; rw.position.set(0, .015, -790); rw.receiveShadow = true; s.add(rw); for (let i = 0; i < 60; i++) for (const x of [-20, 20]) { const l = new THREE.Mesh(new THREE.SphereGeometry(.15, 6, 6), glow(i % 2 ? '#4fc1ff' : '#ffffff', 4)); l.position.set(x, .1, -i * 14 - 10); s.add(l); } }
    // skyline
    if (p.city) {
      const near = p.city === 'near'; const n = near ? 40 : 90;
      for (let i = 0; i < n; i++) { const b = Props.building(rnd, this.lit, near); const a = (rnd() - .5) * (near ? 2.4 : 1.6); const r0 = near ? 50 + rnd() * 70 : 240 + rnd() * 260; b.position.set(Math.sin(a) * r0, 0, -Math.cos(a) * r0); b.rotation.y = rnd() * .3; if (p.water) b.position.y = -.3; s.add(b); }
    }
    // props
    if (p.palms) for (let i = 0; i < p.palms; i++) { const pm = Props.palm(rnd, 6 + rnd() * 4); const side = i % 2 ? 1 : -1; pm.position.set(side * (6 + rnd() * 8), 0, -3 - rnd() * 10); if (p.water && !p.sand && !p.lawn) pm.position.y = -.2; s.add(pm); }
    if (p.mangrove) for (let i = 0; i < 16 * p.mangrove; i++) { const m = Props.mangrove(rnd); const a = (rnd() - .5) * Math.PI * 1.3; const r0 = 14 + rnd() * 40; m.position.set(Math.sin(a) * r0, -.4, -Math.cos(a) * r0); m.scale.setScalar(1 + rnd()); s.add(m); }
    if (p.boats) for (let i = 0; i < 6; i++) { const b = Props.sailboat(rnd); b.position.set(-30 + i * 11 + rnd() * 3, -.8, -18 - rnd() * 20); b.rotation.y = rnd() * Math.PI; s.add(b); const ph = rnd() * 6; this.anim.push(t => { b.position.y = -.8 + Math.sin(t + ph) * .08; b.rotation.z = Math.sin(t * .7 + ph) * .03; }); }
    if (p.dock && !(p.boat)) { const d = Props.dock(30); d.position.set(9, -.55, -10); d.rotation.y = 0; s.add(d); }
    if (p.shack) { const sh = Props.shack(); sh.position.set(-9, -.3, -12); sh.rotation.y = .4; s.add(sh); }
    if (p.crates) for (let i = 0; i < 8; i++) { const c = Props.crate(rnd); c.position.set((rnd() < .5 ? -1 : 1) * (4 + rnd() * 4), p.boat ? .1 : 0, -2 - rnd() * 6); s.add(c); }
    if (p.containers) for (let i = 0; i < 6; i++) { const c = Props.container(['#a83a2a', '#2a5a8a', '#d89a2a', '#3a7a4a'][i % 4]); c.position.set(-14 + i * 6, i % 2 ? 2.6 : 0, -14); s.add(c); }
    if (p.car) { const c = Props.car(['#c23a4a', '#2a6ab8', '#e8c03a'][Math.floor(rnd() * 3)], this.lit > .3); c.position.set(-4.5, 0, -3.5); c.rotation.y = .5; s.add(c); }
    if (p.suv) { const c = Props.car('#0c0c10'); c.scale.set(1.1, 1.25, 1.05); c.position.set(5, 0, -4); c.rotation.y = -.4; s.add(c); }
    if (p.van) { const c = Props.van(); c.position.set(-3, 0, -3); c.rotation.y = .6; s.add(c); }
    if (p.headlights) { for (let i = 0; i < 3; i++) { const c = Props.car('#111', true); c.position.set(-16 + i * 5, 0, -14); c.rotation.y = -1.2; s.add(c); } }
    if (p.fence) { const f = new THREE.Mesh(new THREE.PlaneGeometry(80, 4), M('#ccc', .4, .8, { alphaMap: T('chain'), alphaTest: .4, transparent: false, side: THREE.DoubleSide })); f.position.set(0, 2, -8); f.castShadow = true; s.add(f); for (let i = 0; i < 14; i++) s.add(cyl(.06, .06, 4.4, M('#999', .4, .8), -39 + i * 6, 2.2, -8, 6)); }
    if (p.prisonwall) { s.add(box(120, 7, 2, M('#b8b2a4', .95), 0, 3.5, -24)); for (let i = 0; i < 3; i++) { const tw = box(4, 12, 4, M('#a8a294', .9), -40 + i * 40, 6, -24); s.add(tw); } }
    if (p.hoop) { const h = Props.hoop(); h.position.set(4, 0, -9); s.add(h); }
    if (p.billboard) { const b = Props.billboard(); b.position.set(10, 0, -18); b.rotation.y = -.3; s.add(b); }
    if (p.mansion) { const m = Props.mansion(this.lit > .3); m.position.set(0, 0, -30); s.add(m); }
    if (p.bank) { const b = Props.bank(); b.position.set(0, 0, -22); s.add(b); }
    if (p.pines) for (let i = 0; i < 60; i++) { const t = Props.pine(rnd); const side = rnd() < .5 ? -1 : 1; t.position.set(side * (10 + rnd() * 40), 0, -rnd() * 220); s.add(t); }
    if (p.tent) { const t = Props.tent(); t.position.set(0, 0, -2); s.add(t); }
    if (p.umbrellas) for (let i = 0; i < 6; i++) { const u = Props.umbrella(['#ff2e88', '#2ad1c9', '#ffd166'][i % 3]); u.position.set(-14 + i * 5.5, 0, -6 - rnd() * 4); s.add(u); }
    if (p.wheel) { const w = Props.ferris(); w.position.set(14, 0, -20); w.rotation.y = -.5; s.add(w); this.anim.push((t, dt) => { w.userData.wheel.rotation.z += dt * .06; w.userData.wheel.children.forEach(c => { if (c.userData.cab) c.rotation.z = -w.userData.wheel.rotation.z; }); }); }
    if (p.boathouse) { const b = Props.shack(); b.position.set(-8, -.3, -10); s.add(b); }
    if (p.overpass) { s.add(box(80, 1.5, 10, M('#8a8890', .9), 0, 9, -14)); for (const x of [-12, 12]) s.add(box(1.5, 9, 1.5, M('#8a8890', .9), x, 4.5, -14)); }
    if (p.bridge) { for (let i = 0; i < 30; i++) { const l = Props.streetlight(true); l.position.set(-40 + i * 8, 0, -2); l.rotation.y = -Math.PI / 2; s.add(l); } s.add(box(400, 1, .3, M('#aaa', .5, .5), 0, .6, -1.6)); s.add(box(400, 1.2, 14, M('#6a6870', .9), 0, -.6, 4)); }
    if (p.rail) { for (let i = 0; i < 20; i++) s.add(cyl(.03, .03, 1.1, M('#eee', .3, .8), -9.5 + i, .55, 3.6, 6)); s.add(box(20, .06, .08, M('#eee', .3, .8), 0, 1.1, 3.6)); }
    if (p.stage) { const st = new THREE.Group(); st.add(box(24, 1.5, 10, M('#111', .6), 0, .75, 0)); st.add(box(26, 1, 1, M('#222', .5, .5), 0, 12, -4)); for (const x of [-12.5, 12.5]) st.add(box(1, 12, 1, M('#222', .5, .5), x, 6, -4)); const scr = box(16, 7, .2, M('#000', .2, 0, { emissive: '#ff2e88', emissiveIntensity: 1.2 }), 0, 6, -4.5); st.add(scr); this.anim.push(t => { scr.material.emissive.setHSL((t * .05) % 1, .9, .5); }); st.position.set(0, 0, -26); s.add(st); for (let i = 0; i < 6; i++) { const sl = new THREE.SpotLight(['#ff2e88', '#2ad1c9', '#ffd166'][i % 3], 400, 60, .3, .5, 1); sl.position.set(-10 + i * 4, 12, -26); s.add(sl, sl.target); this.anim.push(t => { sl.target.position.set(Math.sin(t * .7 + i) * 15, 0, -10 + Math.cos(t * .5 + i) * 8); }); } }
    if (p.plane) { const j = Props.jet(); s.add(j); if (p.plane === 2) this.anim.push(t => { const k = (t * .04) % 1; j.position.set(-60 + k * 200, 2 + Math.max(0, k - .3) * 120, -120); j.rotation.z = Math.min(.25, Math.max(0, k - .3) * 2); }); else { j.position.set(10, 1.6, -22); j.rotation.y = .6; } this.anim.push(t => { j.userData.blink.visible = Math.sin(t * 6) > 0; }); }
    if (p.drone) { const d = new THREE.Group(); d.add(box(.6, .12, .6, M('#111', .4, .6))); const b = new THREE.Mesh(new THREE.SphereGeometry(.06, 6, 6), glow('#ff2020', 6)); b.position.y = -.1; d.add(b); s.add(d); this.anim.push(t => { d.position.set(Math.sin(t * .5) * 6, 6 + Math.sin(t * 1.3) * .4, -6); b.visible = Math.sin(t * 8) > 0; }); }
    if (p.lanterns) { const cols = ['#ffd166', '#ff2e88', '#2ad1c9']; for (let r0 = 0; r0 < 2; r0++) for (let i = 0; i < 24; i++) { const l = Props.lantern(cols[i % 3]); l.position.set(-18 + i * 1.6, 5 - Math.sin(i / 23 * Math.PI) * 1.2, -6 - r0 * 6); s.add(l); } const pl = new THREE.PointLight('#ffc070', 20, 20, 2); pl.position.set(0, 4.5, -3); s.add(pl); }
    if (p.crowd) this.crowd(s, rnd, p.o === 'day');
    if (p.neon) { const n = textPlane(p.neon, p.nc, 1.6, '400 120px Monoton, "Big Shoulders Display", sans-serif'); n.position.set(-5, 5, -9); s.add(n); const nl = new THREE.PointLight(p.nc, 20, 16, 2); nl.position.set(-5, 5, -7.5); s.add(nl); this.anim.push(t => { const on = Math.sin(t * 13) > -.9 && !(Math.sin(t * 1.7) > .985); n.visible = on; nl.intensity = on ? 20 : 0; }); if (p.alley) { s.add(box(1, 14, 30, buildingMat('#3a3040', this.lit), -7, 7, -8)); s.add(box(1, 14, 30, buildingMat('#40343a', this.lit), 7, 7, -8)); for (let i = 0; i < 3; i++) s.add(box(1.2, 1.4, 1, M('#2a4a2a', .7, .3), 6, .7, -2 - i * 3)); } }
    if (p.search) for (let i = 0; i < 2; i++) { const g = new THREE.Group(); const cone = new THREE.Mesh(new THREE.ConeGeometry(4, 50, 24, 1, true), new THREE.MeshBasicMaterial({ color: C('#d8e4ff').multiplyScalar(.5), transparent: true, opacity: .12, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); cone.position.y = -25; cone.rotation.x = Math.PI; const holder = new THREE.Group(); holder.add(cone); g.add(holder); const sl = new THREE.SpotLight('#e8eeff', 900, 90, .09, .4, 1.2); g.add(sl, sl.target); g.position.set(i ? 30 : -30, 4, -30); s.add(g); this.anim.push(t => { const a = Math.sin(t * .4 + i * 2) * .9; const tgt = V(Math.sin(a) * 25 - (i ? 30 : -30) * .3, -4, 20 + Math.cos(a) * 6); sl.target.position.copy(tgt); holder.lookAt(g.localToWorld(tgt.clone())); holder.rotateX(-Math.PI / 2); }); }
    if (p.lasers) for (let i = 0; i < 8; i++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, 80, 4), new THREE.MeshBasicMaterial({ color: C(['#ff2e88', '#2ad1c9', '#ffd166'][i % 3]).multiplyScalar(4), toneMapped: false, transparent: true, opacity: .6, blending: THREE.AdditiveBlending })); const hold = new THREE.Group(); l.position.y = 40; hold.add(l); hold.position.set(-12 + i * 3.4, 0, -14); s.add(hold); this.anim.push(t => { hold.rotation.z = Math.sin(t * .9 + i) * .7; hold.rotation.x = Math.cos(t * .6 + i) * .3; }); }
    if (p.fire) this.fire(s, V(0, 0, -12), 1.4);
    if (p.flare) { const f = new THREE.PointLight('#ff4a9a', 80, 60, 1.5); const fm = new THREE.Mesh(new THREE.SphereGeometry(.2, 8, 8), glow('#ff6aaa', 8)); f.add(fm); s.add(f); this.anim.push(t => { const k = (t % 7) / 7; f.position.set(-10 + k * 25, 2 + Math.sin(k * Math.PI) * 18, -20); }); }
    if (p.fireflies) this.particles(s, 120, '#dcff8c', .08, (a, i, t) => { a[i * 3] += Math.sin(t + i) * .01; a[i * 3 + 1] += Math.cos(t * 1.3 + i) * .006; }, 15, 3);
    if (p.rain) this.rain(s);
    if (p.plume) this.smokeCol(s, V(20, 0, -40));
  }
  crowd(s, rnd, day) {
    const n = 160; const geo = new THREE.CapsuleGeometry(.22, .9, 4, 8); const mat = M(day ? '#3a2e44' : '#1a1222', .8);
    const im = new THREE.InstancedMesh(geo, mat, n); const base = []; const m4 = new THREE.Matrix4();
    for (let i = 0; i < n; i++) { const x = (rnd() - .5) * 40, z = -6 - rnd() * 20; if (Math.abs(x) < 4 && z > -9) { base.push(null); continue; } base.push([x, z, rnd() * 6, .9 + rnd() * .25]); }
    im.castShadow = true; s.add(im);
    const heads = new THREE.InstancedMesh(new THREE.SphereGeometry(.16, 8, 6), M('#b08060', .6), n); s.add(heads);
    this.anim.push(t => { base.forEach((b, i) => { if (!b) { m4.makeScale(0, 0, 0); im.setMatrixAt(i, m4); heads.setMatrixAt(i, m4); return; } const y = .8 * b[3] + Math.abs(Math.sin(t * 3.2 + b[2])) * .15; m4.makeScale(b[3], b[3], b[3]); m4.setPosition(b[0], y, b[1]); im.setMatrixAt(i, m4); m4.setPosition(b[0], y + .72 * b[3], b[1]); heads.setMatrixAt(i, m4); }); im.instanceMatrix.needsUpdate = true; heads.instanceMatrix.needsUpdate = true; });
  }
  particles(s, n, color, size, step, spread = 10, h = 3, add = true) {
    const g = new THREE.BufferGeometry(); const a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = (Math.random() - .5) * spread * 2; a[i * 3 + 1] = Math.random() * h; a[i * 3 + 2] = -Math.random() * spread * 1.5; } g.setAttribute('position', new THREE.BufferAttribute(a, 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ size, color: C(color).multiplyScalar(3), map: T('star'), transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, toneMapped: false })); s.add(pts);
    this.anim.push(t => { step(a, 0, t); for (let i = 0; i < n; i++) step(a, i, t); g.attributes.position.needsUpdate = true; }); return pts;
  }
  fire(s, at, k = 1) {
    const n = 260; const g = new THREE.BufferGeometry(); const a = new Float32Array(n * 3), life = new Float32Array(n); for (let i = 0; i < n; i++) life[i] = Math.random();
    g.setAttribute('position', new THREE.BufferAttribute(a, 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ size: 1.6 * k, color: C('#ff7a2a').multiplyScalar(3), map: T('smoke'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); pts.position.copy(at); s.add(pts);
    const l = new THREE.PointLight('#ff7a30', 120 * k, 40, 1.6); l.position.copy(at).add(V(0, 2, 0)); s.add(l);
    this.anim.push((t, dt) => { for (let i = 0; i < n; i++) { life[i] += dt * (.5 + (i % 7) * .08); if (life[i] > 1) life[i] -= 1; const L = life[i]; a[i * 3] = Math.sin(i * 12.9) * 4 * k * (1 - L * .6) + Math.sin(t * 3 + i) * .3; a[i * 3 + 1] = L * 7 * k; a[i * 3 + 2] = Math.cos(i * 7.3) * 2 * k; } g.attributes.position.needsUpdate = true; l.intensity = 120 * k * (.75 + Math.random() * .5); });
    this.smokeCol(s, at.clone().add(V(0, 5, 0)));
  }
  smokeCol(s, at) { const mat = new THREE.SpriteMaterial({ map: T('smoke'), color: '#2a2230', transparent: true, depthWrite: false, opacity: .5 }); const sp = []; for (let i = 0; i < 26; i++) { const m = new THREE.Sprite(mat); s.add(m); sp.push([m, i / 26]); } this.anim.push((t, dt) => { for (const e of sp) { e[1] = (e[1] + dt * .03) % 1; const k = e[1]; e[0].position.set(at.x + k * 25 + Math.sin(t * .3 + k * 9) * 2, at.y + k * 40, at.z - k * 10); e[0].scale.setScalar(4 + k * 26); } }); }
  rain(s) { const n = 4000; const g = new THREE.BufferGeometry(); const a = new Float32Array(n * 6); for (let i = 0; i < n; i++) { const x = (Math.random() - .5) * 40, y = Math.random() * 20, z = (Math.random() - .5) * 40; a.set([x, y, z, x - .03, y - .5, z], i * 6); } g.setAttribute('position', new THREE.BufferAttribute(a, 3)); const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#b8c8ff', transparent: true, opacity: .35 })); s.add(l); this.anim.push((t, dt) => { for (let i = 0; i < n; i++) { let y = a[i * 6 + 1] - dt * 24; if (y < 0) y += 20; a[i * 6 + 1] = y; a[i * 6 + 4] = y - .5; } g.attributes.position.needsUpdate = true; }); }

  // -------------------------------------------------- interior
  interior(p, rnd) {
    const s = this.scene; const W = p.big ? 22 : 12, D = p.big ? 16 : 9, H = p.big ? 7 : 3.6;
    this.r.toneMappingExposure = 1.05; s.fog = p.smoke ? new THREE.FogExp2('#2a1a30', .05) : null;
    s.background = C('#050308');
    const floorMap = { tile: 'tile', concrete: 'concrete', carpet: 'carpet', wood: 'wood', checker: 'checker', marble: 'marble', dance: 'dance' }[p.floor] || 'wood';
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(W, D), M('#fff', p.floor === 'marble' ? .25 : .8, 0, { map: T(floorMap) })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; s.add(fl);
    if (p.floor === 'dance') { fl.material.emissive = C('#ffffff'); fl.material.emissiveMap = T('dance'); fl.material.emissiveIntensity = .5; this.anim.push(t => { fl.material.emissiveIntensity = .3 + Math.abs(Math.sin(t * 4)) * .6; }); }
    const wm = M(p.wall, .9); const z0 = -D / 2;
    // back wall with window opening
    const win = p.win ? { x: W * .2, y: H * .55, w: Math.min(3.4, W * .3), h: Math.min(1.9, H * .45) } : null;
    if (win) {
      s.add(box(W / 2 + win.x - win.w / 2, H, .2, wm, -W / 4 + (win.x - win.w / 2) / 2, H / 2, z0));
      s.add(box(W / 2 - win.x - win.w / 2, H, .2, wm, W / 2 - (W / 2 - win.x - win.w / 2) / 2, H / 2, z0));
      s.add(box(win.w, win.y - win.h / 2, .2, wm, win.x, (win.y - win.h / 2) / 2, z0));
      s.add(box(win.w, H - win.y - win.h / 2, .2, wm, win.x, H - (H - win.y - win.h / 2) / 2, z0));
      const td = TOD[p.win];
      const out = canvasTex(512, 256, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); td.sky.forEach((c, i) => g.addColorStop(i / (td.sky.length - 1), c)); x.fillStyle = g; x.fillRect(0, 0, w, h); const r2 = rand(5); for (let px = 0; px < w; px += 14 + r2() * 24) { const bh = h * (.2 + r2() * .55); x.fillStyle = 'rgba(14,10,26,.9)'; x.fillRect(px, h - bh, 12 + r2() * 20, bh); if (td.lit) for (let yy = h - bh + 6; yy < h; yy += 9) for (let xx = px + 2; xx < px + 12; xx += 5) if (r2() < .35 * td.lit) { x.fillStyle = '#ffd08a'; x.fillRect(xx, yy, 2, 3); } } });
      const o = new THREE.Mesh(new THREE.PlaneGeometry(win.w * 4, win.h * 4), new THREE.MeshBasicMaterial({ map: out, toneMapped: false, color: C('#fff').multiplyScalar(p.win === 'night' ? .9 : 1.4) })); o.position.set(win.x, win.y, z0 - 3); s.add(o);
      const fr = M('#2a1e18', .6); for (const [w, h, x, y] of [[win.w + .2, .1, win.x, win.y + win.h / 2], [win.w + .2, .14, win.x, win.y - win.h / 2], [.08, win.h, win.x, win.y]]) s.add(box(w, h, .26, fr, x, y, z0));
      if (p.blinds) for (let i = 0; i < 14; i++) { const sl = box(win.w, .03, .12, M('#e8e0d0', .6), win.x, win.y + win.h / 2 - .1 - i * win.h / 14, z0 + .15); sl.rotation.x = .9; s.add(sl); }
      if (p.win !== 'night') { const dl = new THREE.DirectionalLight(td.sun, td.si * 1.2); dl.position.set(win.x + 2, win.y + 3, z0 - 8); dl.target.position.set(win.x - 3, 0, 2); dl.castShadow = true; dl.shadow.mapSize.set(2048, 2048); Object.assign(dl.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 30 }); dl.shadow.bias = -.0005; s.add(dl, dl.target); }
    } else s.add(box(W, H, .2, wm, 0, H / 2, z0));
    s.add(box(.2, H, D, wm, -W / 2, H / 2, 0)); s.add(box(.2, H, D, wm, W / 2, H / 2, 0));
    s.add(box(W, .2, D, M(p.wall, .9), 0, H, 0, false));
    s.add(box(W, .25, .06, M('#1a1210', .7), 0, .12, z0 + .12, false));
    // light
    s.add(new THREE.HemisphereLight('#ffffff', p.wall, .7));
    const lamp = new THREE.PointLight(p.lamp, p.big ? 120 : 30, p.big ? 40 : 16, 1.6); lamp.position.set(-W * .15, H - .6, -.5); lamp.castShadow = true; lamp.shadow.mapSize.set(1024, 1024); lamp.shadow.bias = -.002; s.add(lamp);
    if (p.tube) { for (let i = 0; i < (p.big ? 4 : 2); i++) { const tb = box(1.4, .06, .14, glow(p.lamp, 3), -W * .3 + i * (p.big ? 5 : 3), H - .08, -.5, false); s.add(tb); this.anim.push(t => { tb.visible = !(Math.sin(t * 17 + i * 5) > .985); }); } }
    else { const bulb = new THREE.Mesh(new THREE.SphereGeometry(.12, 12, 10), glow(p.lamp, 4)); bulb.position.copy(lamp.position); s.add(bulb); s.add(cyl(.01, .01, .6, M('#111'), lamp.position.x, H - .3, lamp.position.z, 4)); const shade = new THREE.Mesh(new THREE.ConeGeometry(.35, .3, 16, 1, true), M('#2a2018', .7, 0, { side: THREE.DoubleSide })); shade.position.copy(lamp.position).add(V(0, .12, 0)); s.add(shade); }
    // props
    if (p.neon) { const n = textPlane(p.neon, p.nc, .9, '400 120px Monoton, "Big Shoulders Display", sans-serif'); n.position.set(-W * .25, H * .62, z0 + .13); s.add(n); const nl = new THREE.PointLight(p.nc, 10, 8, 2); nl.position.set(-W * .25, H * .62, z0 + 1); s.add(nl); this.anim.push(t => { const on = Math.sin(t * 11) > -.92; n.visible = on; nl.intensity = on ? 10 : 0; }); }
    if (p.fan) { const f = new THREE.Group(); f.position.set(0, H - .35, -.5); f.add(cyl(.02, .02, .3, M('#222'), 0, .15, 0, 6)); for (let i = 0; i < 4; i++) { const b = box(1, .015, .14, M('#3a2a20', .6), .55, 0, 0); const h = new THREE.Group(); h.rotation.y = i * Math.PI / 2; h.add(b); f.add(h); } s.add(f); this.anim.push((t, dt) => { f.rotation.y += dt * 4; }); }
    if (p.bed) { s.add(box(2.4, .5, 3.2, M('#e8dcd0', .9), W * .3, .35, z0 + 2)); s.add(box(2.4, .2, 3.25, M('#6a2a3a', .9), W * .3, .65, z0 + 2.2)); s.add(box(2.4, 1.1, .1, M('#3a2418', .7), W * .3, .55, z0 + .4)); }
    if (p.couch) { const cm = M('#5a4a6a', .95); s.add(box(3, .5, 1, cm, -W * .28, .3, z0 + 1.2)); s.add(box(3, .7, .3, cm, -W * .28, .8, z0 + .75)); for (const x of [-1.4, 1.4]) s.add(box(.25, .7, 1, cm, -W * .28 + x, .45, z0 + 1.2)); }
    if (p.table) { s.add(cyl(.9, .9, .06, M('#3a2418', .5), W * .22, .78, 1.2, 24)); s.add(cyl(.06, .06, .78, M('#222', .4, .6), W * .22, .39, 1.2, 8)); }
    if (p.cardtable) { const t = cyl(1.6, 1.6, .08, M('#1f6a3a', .9), 0, .8, -1.6, 32); s.add(t); s.add(cyl(.1, .3, .8, M('#222', .5), 0, .4, -1.6)); for (let i = 0; i < 9; i++) { const c = box(.12, .005, .17, M('#f6efe2', .6), Math.cos(i) * .8, .85, -1.6 + Math.sin(i) * .6, false); c.rotation.y = i; s.add(c); } const hl = new THREE.SpotLight('#ffcf7a', 60, 8, .5, .6, 1); hl.position.set(0, H - .2, -1.6); hl.target.position.set(0, 0, -1.6); hl.castShadow = true; s.add(hl, hl.target); }
    if (p.counter) { s.add(box(W * .6, 1.05, .8, M('#8a5a3a', .6), -W * .1, .52, z0 + 1.2)); s.add(box(W * .6, .06, .9, M('#e8e0d8', .3), -W * .1, 1.07, z0 + 1.2)); }
    if (p.booth) for (let i = 0; i < 3; i++) { s.add(box(1.8, .9, .5, M('#c23a4a', .6), W * .3, .45, z0 + 1 + i * 2)); s.add(box(1.2, .06, .7, M('#e8e0d8', .3), W * .3, .76, z0 + 1.6 + i * 2)); }
    if (p.books) { for (let sh = 0; sh < 4; sh++) { s.add(box(3, .04, .35, M('#3a2418'), -W * .33, .6 + sh * .55, z0 + .3)); for (let b = 0; b < 22; b++) { const hgt = .35 + rnd() * .12; s.add(box(.1, hgt, .25, M(['#5a1a1a', '#1a3a2a', '#2a2a5a', '#6a5a2a', '#ccc'][Math.floor(rnd() * 5)], .8), -W * .33 - 1.4 + b * .13, .62 + sh * .55 + hgt / 2, z0 + .3)); } } }
    if (p.door) { const d = box(4, 3.2, .1, M('#7a7a80', .5, .5), -W * .25, 1.6, z0 + .12); s.add(d); for (let i = 0; i < 8; i++) s.add(box(4, .03, .14, M('#55555a', .5, .5), -W * .25, .2 + i * .4, z0 + .14, false)); }
    if (p.tools) { s.add(box(2.4, 1.6, .05, M('#3a4a3a', .8), W * .3, 1.6, z0 + .14)); for (let i = 0; i < 10; i++) s.add(box(.05, .3 + rnd() * .3, .04, M('#aaa', .3, .9), W * .3 - 1 + i * .22, 1.6, z0 + .2, false)); s.add(box(1.4, .9, .6, M('#b02a2a', .4, .5), W * .3, .45, z0 + .6)); }
    if (p.car) { const c = Props.car(p.alarm ? '#1a2a6a' : '#e8c03a'); c.position.set(W * .18, 0, -1.2); c.rotation.y = -.35; s.add(c); }
    if (p.crates) for (let i = 0; i < 14; i++) { const c = Props.crate(rnd); c.position.set((rnd() < .5 ? -1 : 1) * (3 + rnd() * W * .35), 0, z0 + 1 + rnd() * 4); s.add(c); if (rnd() < .4) { const c2 = Props.crate(rnd); c2.position.copy(c.position); c2.position.y = 1; s.add(c2); } }
    if (p.mess) for (let i = 0; i < 26; i++) { const m = box(.2 + rnd() * .5, .02 + rnd() * .1, .2 + rnd() * .4, M(['#e8dcd0', '#3a2a20', '#8a2a2a', '#d8c070'][i % 4], .8), (rnd() - .5) * W * .8, .03, (rnd() - .5) * D * .7); m.rotation.y = rnd() * 3; s.add(m); }
    if (p.mirror) { s.add(box(4, 1.4, .04, M('#cfe8ee', .02, 1), -W * .2, 1.8, z0 + .13)); }
    if (p.pole) { const pl = cyl(.1, .1, 1, M('#fff', .3), W * .05, 2, z0 + .3); s.add(pl); const st = []; for (let i = 0; i < 6; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(.105, .02, 4, 16), M(i % 2 ? '#e0344a' : '#2a50e0', .4)); r.rotation.x = Math.PI / 2; s.add(r); st.push(r); } this.anim.push(t => st.forEach((r, i) => { r.position.set(W * .05, 1.55 + ((i / 6 + t * .2) % 1) * .9, z0 + .3); })); }
    if (p.chairs) for (let i = 0; i < 2; i++) { s.add(cyl(.35, .35, .12, M('#c23a4a', .5), -W * .3 + i * 2, .7, z0 + 1.4)); s.add(cyl(.05, .2, .65, M('#ccc', .3, .8), -W * .3 + i * 2, .32, z0 + 1.4)); }
    if (p.dryers) for (let i = 0; i < 5; i++) { const x = -W * .4 + i * 1.1; s.add(box(1, 1.1, .8, M('#dde2e8', .4, .2), x, .55, z0 + .5)); const dr = new THREE.Mesh(new THREE.CircleGeometry(.3, 24), M('#8ab0d0', .1, .5, { emissive: '#3a5a7a', emissiveIntensity: .5 })); dr.position.set(x, .55, z0 + .91); s.add(dr); this.anim.push(t => { dr.rotation.z = t * 4 + i; }); }
    if (p.columns) for (let i = 0; i < 6; i++) for (const z of [-4, 2]) s.add(cyl(.45, .5, H, M('#f2eadc', .4), -W * .42 + i * W * .17, H / 2, z, 18));
    if (p.bars) { for (let i = 0; i < 18; i++) s.add(cyl(.03, .03, H, M('#6a7078', .3, .9), W * .1 + i * .22, H / 2, z0 + 1.4, 6)); s.add(box(4, .08, .08, M('#6a7078', .3, .9), W * .1 + 1.9, H * .55, z0 + 1.4)); }
    if (p.tvglow) { const tvl = new THREE.PointLight('#7aaaff', 6, 8, 2); tvl.position.set(W * .3, 1, 1.5); s.add(tvl); this.anim.push(t => { tvl.intensity = 4 + Math.sin(t * 9) * Math.sin(t * 3.3) * 4; }); }
    if (p.alarm) { const al = new THREE.PointLight('#ff2030', 0, 30, 1.5); al.position.set(0, H - .5, 0); s.add(al); const bulb = new THREE.Mesh(new THREE.SphereGeometry(.15, 8, 8), glow('#ff2030', 5)); bulb.position.set(0, H - .2, z0 + .3); s.add(bulb); this.anim.push(t => { const k = Math.max(0, Math.sin(t * 5)); al.intensity = k * (p.big ? 80 : 20); bulb.visible = k > .2; }); }
    if (p.lasers) for (let i = 0; i < 10; i++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(.015, .015, 40, 4), new THREE.MeshBasicMaterial({ color: C(['#ff2e88', '#2ad1c9', '#ffd166'][i % 3]).multiplyScalar(4), toneMapped: false, transparent: true, opacity: .7, blending: THREE.AdditiveBlending })); const h = new THREE.Group(); l.position.y = -20; h.add(l); h.position.set(-W * .4 + i * W * .09, H - .2, z0 + 2); s.add(h); this.anim.push(t => { h.rotation.z = Math.sin(t * 1.3 + i) * .8; h.rotation.x = Math.cos(t + i) * .4; }); }
    if (p.crowd) this.crowd(s, rnd, false);
    if (p.fire) this.fire(s, V(-W * .25, 0, z0 + 3), .8);
    if (p.smoke) { const mat = new THREE.SpriteMaterial({ map: T('smoke'), color: '#c8b8d8', transparent: true, opacity: .12, depthWrite: false }); for (let i = 0; i < 20; i++) { const sp = new THREE.Sprite(mat); sp.scale.setScalar(4 + rnd() * 4); sp.position.set((rnd() - .5) * W, 1 + rnd() * (H - 1), (rnd() - .5) * D); s.add(sp); const ph = rnd() * 6; this.anim.push(t => { sp.position.x += Math.sin(t * .2 + ph) * .002; }); } }
  }

  // -------------------------------------------------- actors & camera
  stage(cast, pov) {
    const ids = [...new Set(cast)].filter(id => CAST[id]);
    if (!ids.length) return;
    const y = this.floorY || 0;
    // POV on the left, main partner on the right, others behind in an arc
    const others = ids.filter(i => i !== pov);
    const order = pov && ids.includes(pov) ? [pov, ...others] : ids;
    const spots = [V(-.85, y, .4), V(.85, y, .2), V(1.5, y, -1.2), V(-.2, y, -1.6), V(2.4, y, -.4)];
    order.forEach((id, i) => {
      const a = new Actor(id); const sp = spots[i] || V(-2 + i, y, -2); a.root.position.copy(sp); a.baseY = sp.y;
      this.scene.add(a.root); this.actors[id] = a; this.cast.push(id);
    });
    // face the group centre, cheated toward camera
    const centre = new THREE.Vector3(); this.cast.forEach(id => centre.add(this.actors[id].root.position)); centre.divideScalar(this.cast.length);
    this.centre = centre;
    this.cast.forEach((id, i) => {
      const a = this.actors[id]; const d = (this.cast.length === 1 ? V(0, 0, 1) : centre.clone().sub(a.root.position)).setY(0).normalize();
      const toCam = V(0, 0, 1); d.lerp(toCam, this.cast.length === 1 ? 1 : .35).normalize();
      a.root.rotation.y = Math.atan2(d.x, d.z);
      a.look = this.actors[this.cast[i === 0 ? 1 : 0]]?.headPos() || null;
    });
  }
  establish() {
    const c = this.centre || V(0, 0, 0);
    this.camPos.set(c.x + 3, 5.5, c.z + 14); this.camLook.set(c.x, 1.6, c.z - 6); this.wide();
  }
  wide() {
    const c = this.centre || V(0, 0, 0); this.shot = 'wide';
    this.tPos.set(c.x + .3, 1.7, c.z + (this.cast.length > 2 ? 4.6 : 3.9)); this.tLook.set(c.x, 1.3, c.z - .4); this.drift.set(.18, 0, -.05);
    this.cast.forEach((id, i) => { const a = this.actors[id]; const o = this.actors[this.cast[i === 0 ? 1 : 0]]; a.look = o ? o.headPos() : null; a.talking = false; });
  }
  focus(who, remote) {
    const a = this.actors[who];
    if (!a || remote) { // phone/radio: stay on POV, phone to ear
      const p = this.actors[this.cast[0]]; if (!p) return this.wide();
      if (remote) p.phone = true;
      return this.closeOn(p, .9);
    }
    this.cast.forEach(id => { if (this.actors[id] !== a) { this.actors[id].phone = false; this.actors[id].look = a.headPos(); } });
    const listener = this.actors[this.cast.find(id => id !== who)];
    a.look = listener ? listener.headPos() : this.cam.position.clone();
    if (!listener) return this.closeOn(a, 1.3);
    // over-the-shoulder from the listener
    const S = a.headPos(), L = listener.headPos(); const dir = S.clone().sub(L).setY(0).normalize();
    let perp = V(-dir.z, 0, dir.x); if (perp.z < 0) perp.negate();
    this.tPos.copy(L).addScaledVector(dir, -1.05).addScaledVector(perp, .8).add(V(0, .12, 0));
    this.tLook.copy(S).add(V(0, -.05, 0)); this.drift.set(perp.x * .04, 0, perp.z * .04);
    this.cut(); this.shot = 'ots';
  }
  closeOn(a, dist = 1.1) {
    const H = a.headPos(); const f = V(Math.sin(a.root.rotation.y), 0, Math.cos(a.root.rotation.y));
    this.tPos.copy(H).addScaledVector(f, dist).add(V(f.z * .25, .02, 0)); this.tLook.copy(H).add(V(0, -.04, 0)); this.drift.set(0, 0, -.04);
    this.cut(); this.shot = 'close';
  }
  closeUp(who) { const a = this.actors[who] || this.actors[this.cast[0]]; if (a) this.closeOn(a, .85); }
  cut() { this.camPos.copy(this.tPos).addScaledVector(this.drift, -2); this.camLook.copy(this.tLook); }
  talk(who) { for (const id of this.cast) this.actors[id].talking = id === who; if (!who) for (const id of this.cast) this.actors[id].phone = this.actors[id].phone && false; }
  qte(on) { this.qteOn = on; }
  hit(n = 1) { this.shakeK = Math.max(this.shakeK, .12 * n); }

  frame() {
    const dt = Math.min(this.clock.getDelta(), .05), t = this.clock.elapsedTime;
    // adaptive quality
    this.frames.push(dt); if (this.frames.length > 90) { const avg = this.frames.reduce((a, b) => a + b) / this.frames.length; this.frames = []; if (avg > 1 / 26 && this.quality > 0 && !/lockq/.test(location.search)) this.setQuality(this.quality - 1); }
    for (const f of this.anim) f(t, dt);
    for (const id of this.cast) this.actors[id].update(dt, this);
    this.scene.traverse(o => { if (o.userData.crown) { o.userData.crown.rotation.z = Math.sin(t * .8 + o.userData.ph) * .05; o.userData.crown.rotation.x = Math.cos(t * .6 + o.userData.ph) * .04; } });
    // camera
    if (this.orbit || !this.cast.length) {
      const c = this.centre || V(0, 0, 0); const a = t * .04;
      this.tPos.set(c.x + Math.sin(a) * 16, 4 + Math.sin(t * .1) * 1.5, c.z + 10 + Math.cos(a) * 6); this.tLook.set(c.x, 2.5, c.z - 12);
      this.camPos.lerp(this.tPos, dt * .5); this.camLook.lerp(this.tLook, dt * .5);
    } else {
      this.tPos.addScaledVector(this.drift, dt * .25);
      const k = this.shot === 'wide' ? 1.5 : 3; this.camPos.lerp(this.tPos, Math.min(1, dt * k)); this.camLook.lerp(this.tLook, Math.min(1, dt * k * 1.5));
    }
    this.cam.position.copy(this.camPos);
    const hand = this.reduced ? 0 : (this.qteOn ? .03 : .008);
    this.cam.position.x += Math.sin(t * 1.3) * hand + (Math.random() - .5) * this.shakeK; this.cam.position.y += Math.sin(t * 1.7) * hand + (Math.random() - .5) * this.shakeK;
    this.shakeK *= .9;
    this.cam.lookAt(this.camLook);
    if (this.key) { const right = V(1, 0, 0).applyQuaternion(this.cam.quaternion); this.key.position.copy(this.cam.position).addScaledVector(right, .9).add(V(0, .7, 0)); this.key.target.position.copy(this.camLook); const c = this.centre || this.camLook; this.rim.position.set(c.x - 1.5, 2.6, c.z - 2.2); }
    const fov = this.qteOn ? 50 : 42; this.cam.fov = lerp(this.cam.fov, fov, dt * 4); this.cam.updateProjectionMatrix();
    if (this.sun && this.sunDir && this.centre) { this.sun.target.position.copy(this.centre); this.sun.position.copy(this.centre).addScaledVector(this.sunDir, 60); }
    if (this.quality > 0) this.composer.render(); else this.r.render(this.scene, this.cam);
  }
}
