import * as THREE from 'three';
import { Game } from './logic.js';
import { LEVELS, RECIPES } from './levels.js';
import { itemModel, stationModel, chefModel, restHeight, mat, box } from './models.js';

const $ = (id) => document.getElementById(id);
const renderer = new THREE.WebGLRenderer({ canvas: $('scene'), antialias: true, preserveDrawingBuffer: false });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);

let scene, game, levelIndex = 0, chef, held, views, ring, puffs = [], mode = 'menu', clock = 0;

function lights(s) {
  s.add(new THREE.HemisphereLight('#ffffff', '#a99a90', 1.5));
  const sun = new THREE.DirectionalLight('#fff2e0', 1.9);
  sun.position.set(-5, 11, 5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8 });
  sun.shadow.normalBias = 0.03;
  s.add(sun);
}

// Le icone degli ordini sono foto dei modelli 3D.
const icons = {};
function makeIcons() {
  const s = new THREE.Scene(); lights(s);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 10);
  cam.position.set(0, 0.95, 1.05); cam.lookAt(0, 0.12, 0);
  const pr = renderer.getPixelRatio();
  renderer.setPixelRatio(1); renderer.setSize(128, 128, false); renderer.setClearColor(0, 0);
  const shot = (key, item) => {
    const m = itemModel(item); s.add(m); renderer.render(s, cam); icons[key] = renderer.domElement.toDataURL(); s.remove(m);
  };
  for (const t of ['lettuce', 'tomato', 'bun']) shot(t, { type: t, state: 'raw' });
  shot('meat', { type: 'meat', state: 'cooked' });
  for (const [k, r] of Object.entries(RECIPES)) shot(k, { type: 'plate', contents: r.needs });
  renderer.setPixelRatio(pr);
}

function bar() {
  const g = new THREE.Group();
  const part = (color, w, h, order) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ color, depthTest: false }));
    s.center.set(0, 0.5); s.scale.set(w, h, 1); s.position.x = -w / 2; s.renderOrder = order; g.add(s); return s;
  };
  part('#33283d', 0.78, 0.17, 5);
  g.fill = part('#4cc06d', 0.7, 0.09, 6);
  g.visible = false;
  return g;
}

function load(i) {
  levelIndex = i;
  const level = LEVELS[i];
  game = new Game(level);
  // Geometrie e materiali sono condivisi e riusati; si liberano solo le barre.
  scene?.traverse((o) => { if (o.isSprite) o.material.dispose(); });
  scene = new THREE.Scene();
  scene.background = new THREE.Color(level.sky);
  lights(scene);
  const cx = (game.w - 1) / 2, cz = (game.h - 1) / 2;
  const world = new THREE.Group();
  world.position.set(-cx, 0, -cz);
  scene.add(world);
  scene.world = world;
  box(scene, game.w + 0.5, 0.5, game.h + 0.5, '#7a5c4a', 0, -0.36, 0);
  views = game.tiles.map((t) => {
    box(world, 1, 0.1, 1, level.floor[(t.x + t.z) % 2], t.x, -0.05, t.z).castShadow = false;
    if (t.kind === '.') return null;
    const g = stationModel(t.kind), b = bar();
    // I banchi guardano verso la cucina.
    if (t.kind === 'D') g.rotation.y = Math.PI / 2;
    if (t.kind === 'S' && t.z === game.h - 1) g.rotation.y = Math.PI;
    g.position.set(t.x, 0, t.z); b.position.set(t.x, 1.55, t.z);
    world.add(g, b);
    return { t, g, b, model: null, sig: '', knife: g.getObjectByName('knife') };
  });
  ring = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.06, 1.04), new THREE.MeshBasicMaterial({ color: '#fff3a0', transparent: true, opacity: 0.55 }));
  world.add(ring);
  chef = chefModel();
  world.add(chef.group);
  held = { model: null, sig: '' };
  puffs = [];
  $('orders').innerHTML = '';
  resize();
}

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.clearViewOffset();
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  if (!game) return;
  // Avvicina la camera finché tutta la cucina sta nello schermo, sotto gli ordini.
  const hw = game.w / 2, hh = game.h / 2, v = new THREE.Vector3();
  const topLimit = 1 - 2 * Math.min(0.2, 66 / h);
  for (let d = 8; d < 45; d += 0.25) {
    camera.position.set(0, d * 0.83, d * 0.56);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    let top = -9, bottom = 9, side = 0;
    for (const x of [-hw, hw]) for (const [y, z] of [[1, -hh], [0, hh]]) {
      v.set(x, y, z).project(camera);
      top = Math.max(top, v.y); bottom = Math.min(bottom, v.y); side = Math.max(side, Math.abs(v.x));
    }
    if (side < 0.97 && top - bottom < topLimit + 0.97) {
      camera.setViewOffset(w, h, 0, ((topLimit - 0.97) - (top + bottom)) / 2 * h / 2, w, h);
      break;
    }
  }
}
addEventListener('resize', resize);

const signature = (i) => (i ? i.type + (i.state ?? '') + (i.contents ?? '') : '');
function syncItem(slot, item, parent, place) {
  const sig = signature(item);
  if (sig !== slot.sig) {
    if (slot.model) slot.model.removeFromParent();
    slot.model = item ? itemModel(item) : null;
    slot.sig = sig;
    if (slot.model) parent.add(slot.model);
  }
  if (slot.model) place(slot.model);
}

function puff(x, y, z, color, n = 5) {
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(puff.geo ??= new THREE.IcosahedronGeometry(0.09, 0), mat(color));
    m.position.set(x + (Math.random() - 0.5) * 0.3, y, z + (Math.random() - 0.5) * 0.3);
    scene.world.add(m);
    puffs.push({ m, life: 0.6, vx: (Math.random() - 0.5) * 1.4, vy: 0.9 + Math.random(), vz: (Math.random() - 0.5) * 1.4 });
  }
}

let smoke = 0;
function draw(dt) {
  clock += dt;
  const c = game.chef, walk = c.moving ? Math.sin(clock * 16) : 0;
  chef.group.position.set(c.x, 0, c.z);
  const want = Math.atan2(c.dx, c.dz);
  let diff = want - chef.group.rotation.y;
  diff = Math.atan2(Math.sin(diff), Math.cos(diff));
  chef.group.rotation.y += diff * Math.min(1, dt * 16);
  chef.body.position.y = Math.abs(walk) * 0.05 + Math.sin(clock * 3) * 0.008;
  chef.body.rotation.x = c.dash > 0 ? 0.35 : 0;
  chef.legs.forEach((l, i) => { l.position.z = walk * (i ? 0.12 : -0.12); });
  chef.hands.forEach((h, i) => {
    const s = i ? 1 : -1;
    if (c.held) h.position.set(s * 0.24, 0.55, 0.36);
    else if (c.chopping) h.position.set(s * 0.16, 0.68 + (i ? Math.abs(Math.sin(clock * 14)) * 0.2 : 0), 0.4);
    else h.position.set(s * 0.3, 0.45, 0.08 + walk * s * 0.12);
  });
  syncItem(held, c.held, chef.body, (m) => m.position.set(0, 0.55, 0.45));

  const target = mode === 'play' ? game.target() : null;
  ring.visible = !!target;
  if (target) ring.position.set(target.x, 0.76, target.z);
  smoke -= dt;
  for (const v of views) {
    if (!v) continue;
    const { t, b } = v;
    syncItem(v, t.item, scene.world, (m) => m.position.set(t.x, restHeight(t.kind), t.z));
    const burning = t.kind === 'S' && t.item?.state === 'cooked';
    b.visible = t.progress > 0.01;
    if (b.visible) {
      b.fill.scale.x = 0.7 * Math.min(1, t.progress);
      b.fill.material.color.set(burning ? (Math.sin(clock * 14) > 0 ? '#ff5a3c' : '#ffc23c') : '#4cc06d');
    }
    if (v.knife) {
      const cut = c.chopping && t === target;
      v.knife.position.set(cut ? 0.05 : 0.3, 0.85 + (cut ? Math.abs(Math.sin(clock * 14)) * 0.22 : 0), 0);
    }
    if (smoke <= 0 && t.kind === 'S' && t.item) puff(t.x, 1.05, t.z, t.item.state === 'burnt' ? '#3a3638' : '#f4f1ec', 1);
  }
  if (smoke <= 0) smoke = 0.25;
  puffs = puffs.filter((p) => {
    p.life -= dt;
    p.m.position.x += p.vx * dt; p.m.position.y += p.vy * dt; p.m.position.z += p.vz * dt;
    p.m.scale.setScalar(Math.max(0.01, p.life / 0.6));
    if (p.life <= 0) p.m.removeFromParent();
    return p.life > 0;
  });
  renderer.render(scene, camera);
}

// ---------- suoni ----------
let audio;
function tone(f, len = 0.08, type = 'square', vol = 0.05, to = f, delay = 0) {
  if (!audio) return;
  const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + delay;
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(audio.destination); o.start(t); o.stop(t + len);
}
addEventListener('pointerdown', () => {
  const A = window.AudioContext || window.webkitAudioContext;
  if (A) { audio ??= new A(); audio.resume(); }
});

let toastTimer;
function toast(text, ms = 1600) {
  $('toast').textContent = text; $('toast').classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').classList.remove('on'), ms);
}

const reactions = {
  pick: () => tone(420, 0.07, 'triangle', 0.12, 620),
  drop: () => tone(320, 0.07, 'triangle', 0.12, 210),
  no: () => tone(150, 0.1),
  trash: () => tone(200, 0.15, 'sawtooth', 0.04, 80),
  dash: () => { tone(240, 0.12, 'sine', 0.12, 520); puff(game.chef.x, 0.1, game.chef.z, '#fff8ea', 4); },
  chop: (e) => { tone(700, 0.03, 'square', 0.04, 300); puff(e.tile.x, 0.95, e.tile.z, { lettuce: '#6cc04a', tomato: '#e2402f', meat: '#d9575b' }[e.tile.item.type], 2); },
  ready: () => { tone(880, 0.09, 'triangle', 0.12); tone(1175, 0.12, 'triangle', 0.12, 1175, 0.09); },
  burnt: () => { tone(180, 0.4, 'sawtooth', 0.05, 90); toast('Carne bruciata! Buttala nel cestino'); },
  order: () => tone(990, 0.15, 'sine', 0.1),
  expired: () => { tone(220, 0.3, 'square', 0.05, 110); toast('Ordine scaduto: -10'); },
  wrong: () => { tone(150, 0.2); toast('Nessuno ha ordinato questo piatto'); },
  delivered: (e) => { [660, 880, 1320].forEach((f, i) => tone(f, 0.12, 'triangle', 0.13, f, i * 0.09)); toast(`Consegnato! +${e.points}`); puff(game.chef.x, 1.2, game.chef.z, '#f5b82e', 10); },
  over: () => { [660, 520, 390].forEach((f, i) => tone(f, 0.25, 'triangle', 0.13, f, i * 0.2)); finish(); },
};

function hud() {
  const s = Math.ceil(game.time);
  $('time').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  $('time').classList.toggle('low', s <= 20);
  $('score').textContent = game.score;
  const box = $('orders');
  for (const el of [...box.children]) if (!game.orders.some((o) => o.id === +el.dataset.id)) el.remove();
  for (const o of game.orders) {
    let el = box.querySelector(`[data-id="${o.id}"]`);
    if (!el) {
      const r = RECIPES[o.recipe];
      el = document.createElement('div'); el.className = 'order'; el.dataset.id = o.id;
      el.innerHTML = `<div class="bar"></div><img class="dish" src="${icons[o.recipe]}" alt="${r.name}"><div class="needs">${r.needs.map((n) => `<img src="${icons[n]}" alt="">`).join('')}</div>`;
      box.append(el);
    }
    el.firstChild.style.transform = `scaleX(${o.left / o.total})`;
    el.classList.toggle('late', o.left / o.total < 0.3);
  }
}

// ---------- menu ----------
const SAVE = 'cucina-matta';
let save = {};
try { save = JSON.parse(localStorage.getItem(SAVE)) || {}; } catch { /* salvataggio assente o rovinato */ }
const starRow = (n, cls = '') => `<div class="stars ${cls}">${[1, 2, 3].map((i) => (i <= n ? '<em>★</em>' : '★')).join('')}</div>`;

function setMode(m, html = '') {
  mode = m;
  $('hud').hidden = m !== 'play';
  $('menu').hidden = m === 'play';
  $('menu').innerHTML = html;
  releaseInput();
}
function menu() {
  setMode('menu', `<h1>Cucina Matta</h1><div class="cards">${LEVELS.map((l, i) => {
    const locked = i > 0 && !(save[i - 1]?.stars > 0);
    return `<button class="card" data-play="${i}" ${locked ? 'disabled' : ''}><b>${l.name}</b>${starRow(save[i]?.stars ?? 0)}<small>${locked ? 'Prendi una stella nella cucina prima' : `Record: ${save[i]?.score ?? 0}`}</small></button>`;
  }).join('')}</div><small>Versione 1.${VERSION}</small>`);
}
function play(i) { load(i); setMode('play'); toast(LEVELS[i].hint, 4500); }
function pause() {
  if (mode !== 'play') return;
  setMode('pause', '<h1>Pausa</h1><div class="row"><button class="go" data-resume>Continua</button><button class="go alt" data-play="' + levelIndex + '">Ricomincia</button><button class="go alt" data-menu>Menu</button></div>');
}
function finish() {
  const stars = game.stars(), old = save[levelIndex] ?? { stars: 0, score: 0 };
  save[levelIndex] = { stars: Math.max(stars, old.stars), score: Math.max(game.score, old.score) };
  try { localStorage.setItem(SAVE, JSON.stringify(save)); } catch { /* memoria non disponibile */ }
  const next = LEVELS[levelIndex + 1] && save[levelIndex].stars > 0;
  setMode('over', `<h1>${stars ? 'Turno finito!' : 'Riproviamo?'}</h1>${starRow(stars, 'big')}<div>Punti: ${game.score} · Consegnati: ${game.delivered} · Persi: ${game.failed}${stars < 3 ? `<br>Prossima stella a ${game.level.stars[stars]} punti` : ''}</div>
    <div class="row">${next ? `<button class="go" data-play="${levelIndex + 1}">Prossima cucina</button>` : ''}<button class="go ${next ? 'alt' : ''}" data-play="${levelIndex}">Rigioca</button><button class="go alt" data-menu>Menu</button></div>`);
}
$('menu').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b || b.disabled) return;
  if (b.dataset.play) play(+b.dataset.play);
  else if ('resume' in b.dataset) setMode('play');
  else menu();
});
$('pause').addEventListener('click', pause);
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
// Chiamata dal tasto Indietro di Android: true = gestito dal gioco.
window.onAndroidBack = () => { if (mode === 'menu') return false; if (mode === 'play') pause(); else menu(); return true; };

// Un aggiornamento scaricato può ricaricare il gioco solo dal menu.
window.canReload = () => mode === 'menu';

// ---------- comandi ----------
const keys = new Set(), stick = { id: null, x: 0, y: 0, ox: 0, oy: 0 };
function releaseInput() { keys.clear(); resetStick(); }
function resetStick() {
  Object.assign(stick, { id: null, x: 0, y: 0 });
  $('knob').style.transform = ''; $('stick').style.cssText = '';
}
$('hud').addEventListener('pointerdown', (e) => {
  if (e.target.closest('button') || stick.id !== null || e.clientX > innerWidth * 0.55) return;
  stick.id = e.pointerId; stick.ox = e.clientX; stick.oy = e.clientY;
  $('stick').style.cssText = `left:${e.clientX - 62}px;top:${e.clientY - 62}px;bottom:auto`;
});
addEventListener('pointermove', (e) => {
  if (e.pointerId !== stick.id) return;
  const dx = e.clientX - stick.ox, dy = e.clientY - stick.oy, d = Math.hypot(dx, dy), k = Math.min(1, 50 / (d || 1));
  stick.x = dx * k / 50; stick.y = dy * k / 50;
  $('knob').style.transform = `translate(${dx * k}px,${dy * k}px)`;
});
for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, (e) => { if (e.pointerId === stick.id) resetStick(); });
for (const [id, fn] of [['grab', 'grab'], ['act', 'action']]) {
  $(id).addEventListener('pointerdown', (e) => { e.preventDefault(); $(id).classList.add('down'); if (mode === 'play') game[fn](); });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) $(id).addEventListener(ev, () => $(id).classList.remove('down'));
}
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('keydown', (e) => {
  if (mode !== 'play' || e.repeat) return;
  if (e.code === 'Space') { e.preventDefault(); game.grab(); } else if (e.code === 'KeyE') game.action();
  else if (e.code === 'Escape') pause(); else keys.add(e.code);
});
addEventListener('keyup', (e) => keys.delete(e.code));
const axis = (a, b, c, d) => (keys.has(a) || keys.has(b) ? 1 : 0) - (keys.has(c) || keys.has(d) ? 1 : 0);

// ---------- ciclo ----------
makeIcons();
load(0);
menu();
let last = performance.now();
renderer.setAnimationLoop((now) => {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  if (mode === 'play') {
    game.update(dt, stick.x || axis('KeyD', 'ArrowRight', 'KeyA', 'ArrowLeft'), stick.y || axis('KeyS', 'ArrowDown', 'KeyW', 'ArrowUp'));
    hud();
    for (const e of game.events.splice(0)) reactions[e.type]?.(e);
  }
  draw(dt);
});
window.__cucina = { get game() { return game; }, play };
