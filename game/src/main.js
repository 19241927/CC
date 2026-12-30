import * as THREE from 'three';
import { Game } from './logic.js';
import { RECIPES, UPGRADES, BRANCHES, DECOR, STYLES, missingFor, canBuy, buy, buyDecor, planDay, validBar } from './bar.js';
import { itemModel, dirtModel, stationModel, catModel, roomModel, iconModel, shade, moveHand, restHeight, mat, box, CHOICES, HELPER_LOOK, randomLook, validLook } from './models.js';

const $ = (id) => document.getElementById(id);
const renderer = new THREE.WebGLRenderer({ canvas: $('scene'), antialias: true, preserveDrawingBuffer: false });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);

let helper, shown = 0; // aiutante e monete già arrivate in cassa
let scene, game, chef, held, views, ring, puffs = [], cats = new Map(), mode = 'menu', clock = 0, gesture = null;

function read(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } // assente o rovinato
}
function write(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* memoria non disponibile */ }
}
const LOOK = 'miao-gattino';
let myLook = validLook(read(LOOK));
const SAVE = 'miao-bar-3';
const cafe = validBar(read(SAVE)); // il nostro bar: giorno, monete, acquisti e colori
const store = () => write(SAVE, cafe);

function lights(s) {
  s.add(new THREE.HemisphereLight('#ffffff', '#a99a90', 1.5));
  const sun = new THREE.DirectionalLight('#fff2e0', 1.9);
  sun.position.set(-5, 11, 5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -9.5, right: 9.5, top: 9, bottom: -9 });
  sun.shadow.normalBias = 0.03;
  s.add(sun);
}

// Le icone degli ordini sono foto dei modelli 3D.
const icons = {};
const iconScene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.1, 10);
function snapshot(m) {
  const pr = renderer.getPixelRatio(), size = renderer.getSize(new THREE.Vector2());
  renderer.setPixelRatio(1); renderer.setSize(128, 128, false); renderer.setClearColor(0, 0);
  iconScene.add(m); renderer.render(iconScene, cam);
  const url = renderer.domElement.toDataURL();
  iconScene.remove(m); renderer.setPixelRatio(pr); renderer.setSize(size.x, size.y, false);
  return url;
}
function makeIcons() {
  lights(iconScene);
  cam.position.set(0.25, 0.95, 1.15); cam.lookAt(0, 0.14, 0);
  for (const [type, state] of [['bowl', 'empty'], ['sardine', 'raw'], ['sardine', 'cooked'], ['sardine', 'chopped'], ['bread', 'raw']]) icons[`${type}-${state}`] = snapshot(itemModel({ type, state }));
  for (const [k, r] of Object.entries(RECIPES)) icons[k] = snapshot(itemModel(r.bowl ? { type: 'bowl', state: r.bowl } : { type: 'plate', contents: r.needs }));
  for (const k of ['piatto', 'fornello', 'tagliere', 'bidone', 'montalatte', 'fragola-ingrediente', 'miele-ingrediente', ...Object.keys(UPGRADES)]) icons[k] ??= snapshot(iconModel(k));
}

function progressBar() {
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

// Prepara il locale così com'è adesso, pronto per una nuova giornata.
function load() {
  const plan = planDay(cafe), { style } = cafe;
  game = new Game(plan);
  // Geometrie e materiali sono condivisi e riusati; si liberano solo le barre.
  scene?.traverse((o) => { if (o.isSprite) o.material.dispose(); });
  scene = new THREE.Scene();
  scene.background = new THREE.Color(SKY[0][1]);
  lights(scene);
  const cx = (game.w - 1) / 2, cz = (game.h - 1) / 2;
  const world = new THREE.Group();
  world.position.set(-cx, 0, -cz);
  scene.add(world);
  scene.world = world;
  box(scene, game.w + 0.5, 0.5, game.h + 0.5, '#7a5c4a', 0, -0.36, 0);
  const hall = [style.hall, shade(style.hall, 0.92)], floor = [style.floor, shade(style.floor, 0.9)];
  views = game.tiles.map((t) => {
    box(world, 1, 0.1, 1, '~Ao'.includes(t.kind) ? hall[t.z % 2] : floor[(t.x + t.z) % 2], t.x, -0.05, t.z).castShadow = false;
    if ('.~o'.includes(t.kind)) return null;
    const g = stationModel(t.kind, style.counter, cafe.owned.includes('cuscini')), b = progressBar();
    // I banchi ai lati guardano verso il barista.
    if (t.x === 0) g.rotation.y = Math.PI / 2;
    if (t.x === game.w - 1) g.rotation.y = -Math.PI / 2;
    g.position.set(t.x, 0, t.z); b.position.set(t.x, t.kind === 'A' ? 1.2 : 1.55, t.z);
    world.add(g, b);
    return { t, g, b, model: null, sig: '', dirt: null, dirty: null, knife: g.getObjectByName('knife'), jet: g.getObjectByName('jet') };
  });
  ring = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.06, 1.04), new THREE.MeshBasicMaterial({ color: '#fff3a0', transparent: true, opacity: 0.55 }));
  world.add(ring);
  const seats = game.tiles.filter((t) => t.kind === 'D');
  world.add(roomModel(game.w, seats.map((t) => t.x), seats[0].z, style, cafe.decor));
  for (const old of [chef, helper, ...[...cats.values()].map((v) => v.cat)]) old?.dispose();
  chef = catModel({ ...myLook, shoes: cafe.owned.includes('scarpette') });
  gesture = null;
  cats.clear();
  world.add(chef.group);
  helper = game.helper && catModel(HELPER_LOOK);
  if (helper) world.add(helper.group);
  held = { model: null, sig: '' };
  shown = 0;
  puffs = [];
  $('orders').innerHTML = '';
  resize();
}

// Il cielo segue la giornata: mattina, pomeriggio, tramonto, sera.
const SKY = [[0, '#a9dcea'], [0.45, '#8fcbd9'], [0.75, '#f0b48c'], [1, '#5f5a94']].map(([t, c]) => [t, new THREE.Color(c)]);
function paintSky() {
  const t = 1 - game.time / game.plan.time, i = Math.max(1, SKY.findIndex(([at]) => at >= t));
  const [[a, from], [b, to]] = [SKY[i - 1], SKY[i]];
  scene.background.lerpColors(from, to, Math.min(1, (t - a) / (b - a)));
}

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.clearViewOffset();
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  if (!game) return;
  // Avvicina la camera finché tutto il bar sta nello schermo, sotto il punteggio.
  const hw = game.w / 2, hh = game.h / 2, v = new THREE.Vector3();
  const share = mode === 'decor' ? 0.42 : 1; // con il pannello aperto il bar sta a sinistra
  const topLimit = 1 - 2 * Math.min(0.2, 58 / h);
  for (let d = 8; d < 70; d += 0.25) {
    camera.position.set(0, d * 0.85, d * 0.53);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    let top = -9, bottom = 9, side = 0;
    for (const x of [-hw, hw]) for (const [y, z] of [[2.2, -hh], [0, hh]]) {
      v.set(x, y, z).project(camera);
      top = Math.max(top, v.y); bottom = Math.min(bottom, v.y); side = Math.max(side, Math.abs(v.x));
    }
    if (side < 0.97 * share && top - bottom < topLimit + 0.97) {
      camera.setViewOffset(w, h, w * (1 - share) / 2, ((topLimit - 0.97) - (top + bottom)) / 2 * h / 2, w, h);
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

// Movimenti comuni a barista e clienti; restituisce l'oscillazione del passo.
function animate(cat, who, moving, dt) {
  const id = who.id ?? 0, walk = moving ? Math.sin(clock * 14 + id) : 0;
  cat.group.position.set(who.x, Math.abs(walk) * 0.05, who.z);
  let diff = Math.atan2(who.dx, who.dz) - cat.group.rotation.y;
  diff = Math.atan2(Math.sin(diff), Math.cos(diff));
  cat.group.rotation.y += diff * Math.min(1, dt * 14);
  cat.body.position.y = Math.sin(clock * 2.6 + id) * 0.005; // respira
  cat.body.rotation.set(moving ? 0.08 : 0, 0, walk * 0.05);
  cat.head.rotation.set(0, 0, Math.sin(clock * 1.7 + id * 2) * 0.05);
  cat.tail.rotation.y = Math.sin(clock * 3.2 + id) * 0.55;
  cat.legs.forEach((l, i) => { l.rotation.x = walk * (i ? 0.75 : -0.75); });
  const blink = (clock + id * 1.3) % 3.4 < 0.12 ? 0.1 : 1;
  for (const e of cat.eyes) e.scale.y = blink;
  cat.knife.visible = cat.spatula.visible = cat.cloth.visible = false;
  return walk;
}
const relaxed = (cat, i, walk, k) => { const s = i ? 1 : -1; moveHand(cat, i, s * 0.27, 0.43, 0.04 - walk * s * 0.16, k); };
function putTool(cat, tool, i) { tool.visible = true; tool.position.copy(cat.arms[i].hand); }

// Cosa sta facendo il barista in questo momento.
function drawChef(dt, target) {
  const c = game.chef, k = Math.min(1, dt * 18), walk = animate(chef, c, c.moving, dt), t = target;
  if (c.dash > 0) chef.body.rotation.x = 0.4;
  if (gesture && (gesture.left -= dt) <= 0) gesture = null;
  const g = gesture?.type, p = gesture ? 1 - gesture.left / gesture.time : 0;
  const near = !c.moving && !c.held && t;
  chef.idle = c.moving || c.held || c.chopping || c.cleaning || g ? 0 : chef.idle + dt;

  if (c.held) {
    // Da cameriere: zampa alzata dal lato della camera, così si vede sempre.
    const toCamera = -Math.sin(chef.group.rotation.y);
    if (Math.abs(toCamera) > 0.35) chef.want = Math.sign(toCamera);
    chef.want ??= 1;
    chef.side += (chef.want - chef.side) * Math.min(1, dt * 12);
    const lift = (1 - Math.min(1, Math.abs(chef.side))) * 0.55, up = chef.want > 0 ? 1 : 0;
    moveHand(chef, up, chef.side * 0.5, 0.9 + lift, 0.1, Math.min(1, dt * 30));
    relaxed(chef, 1 - up, walk, k);
    syncItem(held, c.held, chef.body, (m) => m.position.set(chef.side * 0.56, 0.97 + lift, 0.1));
  } else {
    syncItem(held, null);
    if (c.chopping) {
      const hit = Math.abs(Math.sin(clock * 14));
      moveHand(chef, 0, -0.13, 0.79, 0.5, k); moveHand(chef, 1, 0.1, 0.86 + hit * 0.2, 0.46, 1);
      putTool(chef, chef.knife, 1); chef.knife.rotation.x = -hit * 0.5;
      chef.body.rotation.x = 0.14; chef.head.rotation.x = 0.2;
    } else if (near && t.kind === 'K' && t.item?.state === 'empty') {
      // Versa il latte: una zampa sul rubinetto, l'altra sul fianco, e dondola contento.
      moveHand(chef, 1, 0.08, 1.05 + Math.sin(clock * 9) * 0.03, 0.56, k); moveHand(chef, 0, -0.25, 0.5, 0.1, k);
      chef.body.rotation.z = Math.sin(clock * 5) * 0.07; chef.head.rotation.x = 0.22; chef.tail.rotation.y *= 1.5;
    } else if (near && t.kind === 'S' && t.item) {
      // Gira la sardina con la paletta.
      const flip = Math.max(0, Math.sin(clock * 5));
      moveHand(chef, 1, 0.1, 0.86 + flip * 0.16, 0.4, k); moveHand(chef, 0, -0.25, 0.5, 0.1, k);
      putTool(chef, chef.spatula, 1); chef.spatula.rotation.x = 0.15 - flip * 0.5; chef.head.rotation.x = 0.18;
    } else if (chef.idle > 5 && chef.idle % 7 > 5) {
      // Senza niente da fare si lecca la zampina.
      moveHand(chef, 1, 0.1, 0.93 + Math.sin(clock * 9) * 0.05, 0.37, k); relaxed(chef, 0, 0, k);
      chef.head.rotation.set(0.12 + Math.sin(clock * 9) * 0.06, 0, -0.15);
    } else for (const i of [0, 1]) relaxed(chef, i, walk, k);
  }

  if (c.cleaning && t) { // strofina in tondo con lo straccio, con la zampa libera
    const i = c.held && chef.want > 0 ? 0 : 1, s = i ? 1 : -1;
    moveHand(chef, i, s * 0.06 + Math.cos(clock * 11) * 0.15, t?.kind === 'D' ? 0.77 : 0.53, 0.5 + Math.sin(clock * 11) * 0.09, 1);
    putTool(chef, chef.cloth, i);
    chef.body.rotation.x = 0.24; chef.body.rotation.z += Math.cos(clock * 11) * 0.05; chef.head.rotation.x = 0.15;
    if ((chef.rub = (chef.rub ?? 0) - dt) <= 0) { chef.rub = 0.18; tone(900 + Math.random() * 300, 0.05, 'sine', 0.03, 1500); puff(t.x, t.kind === 'D' ? 0.95 : 0.65, t.z, '#eaf7fb', 1); }
  }

  if (g === 'reach') { // si sporge per prendere o posare
    const out = Math.sin(p * Math.PI);
    chef.body.rotation.x += out * 0.3;
    for (const i of [0, 1]) if (!c.held || i !== (chef.want > 0 ? 1 : 0)) moveHand(chef, i, (i ? 1 : -1) * 0.13, 0.55 + out * 0.4, 0.15 + out * 0.42, 0.6);
  } else if (g === 'happy' || g === 'scared') {
    const up = Math.abs(Math.sin(p * Math.PI * (g === 'happy' ? 2 : 1)));
    chef.group.position.y += up * 0.3; // salta tutto intero, con le gambe raccolte
    chef.legs.forEach((l, i) => { l.rotation.x = (i ? 0.5 : -0.5) * up; });
    if (!c.held) for (const i of [0, 1]) moveHand(chef, i, (i ? 1 : -1) * 0.36, 1.12, 0.12, 0.5);
  } else if (g === 'no') chef.head.rotation.y = Math.sin(p * Math.PI * 4) * 0.45;
}
function drawHelper(dt) {
  const h = game.helper, k = Math.min(1, dt * 14), walk = animate(helper, { ...h, id: 7 }, h.moving, dt);
  relaxed(helper, 0, walk, k);
  if (!h.cleaning) return relaxed(helper, 1, walk, k);
  moveHand(helper, 1, 0.06 + Math.cos(clock * 8) * 0.14, h.job?.kind === 'D' ? 0.77 : 0.53, 0.48 + Math.sin(clock * 8) * 0.08, 1);
  putTool(helper, helper.cloth, 1);
  helper.body.rotation.x = 0.22;
}
const act = (type, time) => { gesture = { type, time, left: time }; };

const spot = new THREE.Vector3();
function drawCustomers(dt) {
  for (const [id, v] of cats) if (!game.customers.some((c) => c.id === id)) { v.cat.group.removeFromParent(); v.cat.dispose(); for (const s of v.slots) s.model?.removeFromParent(); cats.delete(id); }
  for (const c of game.customers) {
    let v = cats.get(c.id);
    if (!v) {
      v = { cat: catModel({ ...randomLook(), apron: null }), slots: [0, 1].map(() => ({ model: null, sig: '' })), age: 0, chew: 0 };
      scene.world.add(v.cat.group); cats.set(c.id, v);
    }
    const { cat } = v, k = Math.min(1, dt * 14), waiting = c.state === 'waiting', done = c.state === 'done', eating = c.state === 'eating', { table } = c.spot;
    const seated = waiting || eating || done, hurry = waiting && c.left / c.total < 0.2;
    const walk = animate(cat, c, !seated && c.pause <= 0, dt);
    cat.group.visible = !(c.state === 'entering' && c.pause > 0); // gli amici entrano uno dietro l'altro
    v.age = seated ? v.age + dt : 0;
    if (seated) { cat.group.position.y = table ? 0 : 0.16; cat.legs.forEach((l) => { l.rotation.x = -1.25; }); } // sullo sgabello
    const eaten = eating ? 1 - c.eat / c.eatTime : done ? 1 : 0, course = Math.min(c.got.length - 1, Math.floor(eaten * c.got.length));
    if (eating) {
      cat.tail.rotation.y *= 1.6;
      const y = table ? 0.52 : 0.63, chew = Math.sin(clock * 9);
      if (c.got[course].type === 'bowl') { // lecca il latte con il muso nella ciotola
        cat.body.rotation.x = 0.3; cat.head.rotation.x = 0.42 + chew * 0.12;
        for (const i of [0, 1]) moveHand(cat, i, (i ? 1 : -1) * 0.22, y, 0.42, k);
      } else { // porta i bocconi alla bocca, una zampa alla volta
        const bite = (Math.sin(clock * 4.5) + 1) / 2;
        cat.body.rotation.x = 0.1; cat.head.rotation.x = 0.1 + bite * 0.08 + chew * 0.04;
        moveHand(cat, 0, -0.2, y, 0.42, k); moveHand(cat, 1, 0.16 - bite * 0.1, y + bite * 0.36, 0.44 - bite * 0.04, k);
      }
      v.chew -= dt;
      if (v.chew <= 0) { v.chew = 0.7; tone(260 + Math.random() * 80, 0.04, 'triangle', 0.035, 180); if (c.got[course].type !== 'bowl') puff(c.x + c.dx * 0.35, 0.95, c.z + 0.1, '#e0b070', 1); }
    } else if (hurry) { // tamburella con la zampa
      cat.head.rotation.y = Math.sin(clock * 2) * 0.25;
      moveHand(cat, 1, 0.2, 0.65 + Math.abs(Math.sin(clock * 6)) * 0.08, 0.45, 1); moveHand(cat, 0, -0.2, 0.62, 0.38, k);
    } else if (done) { // ha finito: chiacchiera e aspetta l'amico
      cat.head.rotation.x = Math.sin(clock * 3 + c.id) * 0.08; moveHand(cat, 0, -0.2, 0.55, 0.36, k); moveHand(cat, 1, 0.24, 0.62 + Math.sin(clock * 4) * 0.08, 0.34, k);
    } else if (waiting && v.age < 1.3) { // saluta quando si siede
      moveHand(cat, 1, 0.4 + Math.sin(clock * 16) * 0.09, 1.1, 0.12, k); relaxed(cat, 0, 0, k);
    } else if (waiting) for (const i of [0, 1]) moveHand(cat, i, (i ? 1 : -1) * 0.2, 0.62, 0.38, k);
    else {
      for (const i of [0, 1]) relaxed(cat, i, walk, k);
      if (c.state === 'leaving') { if (c.happy) cat.group.position.y *= 2.6; else cat.head.rotation.x = 0.35; }
    }
    v.slots.forEach((slot, i) => {
      let item = c.state === 'leaving' ? null : c.got[i];
      const apart = c.got.length > 1 ? (i ? 0.24 : -0.24) : 0;
      // Finita la portata resta la stoviglia vuota.
      if (item && (eating || done) && eaten * c.got.length > i + 0.75) item = item.type === 'bowl' ? { type: 'bowl', state: 'empty' } : { type: 'plate', contents: [] };
      syncItem(slot, item ?? null, scene.world, (m) => {
        m.scale.setScalar(c.got.length > 1 ? 0.75 : 1);
        if (table) m.position.set(c.x + c.dx * 0.55, 0.56, c.z + apart);
        else m.position.set(c.x + apart, 0.82, c.spot.tile.z - 0.22);
      });
    });
    if (!waiting) continue;
    const el = $('orders').querySelector(`[data-id="${c.id}"]`);
    if (!el) continue;
    // Il fumetto segue la testa del gattino.
    spot.set(c.x, 1.86, c.z).applyMatrix4(scene.world.matrixWorld).project(camera);
    el.style.left = `${(spot.x + 1) / 2 * innerWidth}px`;
    el.style.top = `${(1 - spot.y) / 2 * innerHeight}px`;
  }
}

let smoke = 0;
function draw(dt) {
  clock += dt;
  if (mode === 'cat') return drawStudio(dt);
  if (mode === 'play') paintSky();
  drawCustomers(dt);

  const c = game.chef, target = mode === 'play' ? game.target() : null;
  drawChef(dt, target);
  if (helper) drawHelper(dt);
  ring.visible = !!target;
  if (target) ring.position.set(target.x, target.kind === 'A' ? 0.5 : 0.76, target.z);
  smoke -= dt;
  for (const v of views) {
    if (!v) continue;
    const { t, b } = v;
    syncItem(v, t.item, scene.world, (m) => m.position.set(t.x, restHeight(t.kind), t.z));
        b.visible = t.progress > 0.01;
    if (b.visible) b.fill.scale.x = 0.7 * Math.min(1, t.progress);
    if (v.dirty !== t.dirty.length) { v.dirt?.removeFromParent(); v.dirty = t.dirty.length; v.dirt = dirtModel(t.dirty, t.kind === 'D'); v.dirt.position.x = t.x; v.dirt.position.z = t.z; scene.world.add(v.dirt); }
    if (v.jet) v.jet.visible = t.item?.state === 'empty';
    if (v.knife) v.knife.visible = !(c.chopping && t === target); // ce l'ha in mano il barista
    if (smoke <= 0 && t.kind === 'S' && t.item) puff(t.x, 1.05, t.z, '#f4f1ec', 1);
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

// Un miagolio: sale, poi scende.
function meow(pitch = 1, delay = 0) {
  if (!audio) return;
  const o = audio.createOscillator(), f = audio.createBiquadFilter(), g = audio.createGain(), t = audio.currentTime + delay;
  o.type = 'sawtooth'; f.type = 'bandpass'; f.Q.value = 3;
  o.frequency.setValueAtTime(420 * pitch, t); o.frequency.linearRampToValueAtTime(680 * pitch, t + 0.12); o.frequency.linearRampToValueAtTime(380 * pitch, t + 0.42);
  f.frequency.setValueAtTime(700, t); f.frequency.linearRampToValueAtTime(1900, t + 0.14); f.frequency.linearRampToValueAtTime(700, t + 0.42);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.16, t + 0.08); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
  o.connect(f).connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.46);
}

let toastTimer;
function toast(text, ms = 1600) {
  $('toast').textContent = text; $('toast').classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').classList.remove('on'), ms);
}

// Le monete saltano fuori, volano nella cassa e tintinnano una per una.
const place3d = new THREE.Vector3();
function flyCoins(x, y, z, points) {
  place3d.set(x, y, z).applyMatrix4(scene.world.matrixWorld).project(camera);
  const from = [(place3d.x + 1) / 2 * innerWidth, (1 - place3d.y) / 2 * innerHeight], till = $('score').getBoundingClientRect();
  const to = [till.left + 20, till.top + 20], n = Math.min(points, 7), day = game;
  const label = document.createElement('div');
  label.className = 'gain'; label.textContent = `+${points}`; label.style.cssText = `left:${from[0]}px;top:${from[1]}px`;
  $('hud').append(label);
  label.animate([{ transform: 'translate(-50%,-60%)', opacity: 0 }, { transform: 'translate(-50%,-150%)', opacity: 1, offset: 0.25 }, { transform: 'translate(-50%,-190%)', opacity: 0 }], { duration: 1300 }).onfinish = () => label.remove();
  for (let i = 0; i < n; i++) {
    const el = document.createElement('b'), worth = Math.floor(points * (i + 1) / n) - Math.floor(points * i / n);
    el.className = 'coin flying';
    $('hud').append(el);
    const at = (px, py, s) => `translate(${px}px,${py}px) scale(${s})`, spread = (i - (n - 1) / 2) * 15;
    el.animate([
      { transform: at(...from, 0.3), easing: 'ease-out' },
      { transform: at(from[0] + spread, from[1] - 34 - (i % 2) * 12, 1.25), offset: 0.28, easing: 'ease-in' },
      { transform: at(from[0] + spread, from[1] - 6, 1.1), offset: 0.45, easing: 'ease-in-out' },
      { transform: at(...to, 0.9) },
    ], { duration: 950, delay: i * 75, fill: 'both' }).onfinish = () => {
      el.remove();
      if (day !== game) return;
      shown += worth;
      tone(1568 + i * 60, 0.05, 'square', 0.025); tone(2093 + i * 80, 0.16, 'triangle', 0.07, 2093 + i * 80, 0.05); // cling!
      $('score').animate([{ transform: 'scale(1.18)' }, { transform: 'scale(1)' }], 160);
    };
  }
}

const reactions = {
  pick: () => act('reach', 0.22) || tone(420, 0.07, 'triangle', 0.12, 620),
  drop: () => act('reach', 0.22) || tone(320, 0.07, 'triangle', 0.12, 210),
  no: () => { act('no', 0.4); tone(150, 0.1); },
  trash: () => act('reach', 0.25) || tone(200, 0.15, 'sawtooth', 0.04, 80),
  dash: () => { tone(240, 0.12, 'sine', 0.12, 520); puff(game.chef.x, 0.1, game.chef.z, '#fff8ea', 4); },
  chop: (e) => { tone(700, 0.03, 'square', 0.04, 300); puff(e.tile.x, 0.95, e.tile.z, '#8fb4cf', 2); },
  ready: () => { tone(880, 0.09, 'triangle', 0.12); tone(1175, 0.12, 'triangle', 0.12, 1175, 0.09); },
  topping: (e) => { act('reach', 0.35); tone(520, 0.2, 'sine', 0.1, 880); puff(e.tile.x, 1.15, e.tile.z, e.tile.kind === 'R' ? '#ef7f98' : '#e8a62d', 5); },
  dirty: () => { if (!game.toldDirty && cafe.day < 3) { game.toldDirty = true; toast('Ha lasciato la ciotolina! Avvicinati e premi Pulisci', 4000); } },
  cleaned: (e) => { if (e.tile === game.target()) act('happy', 0.5); tone(880, 0.08, 'triangle', 0.08); flyCoins(e.tile.x, e.tile.kind === 'D' ? 1 : 0.8, e.tile.z, e.points); },
  paid: (e) => flyCoins(e.x, 1.1, e.z, e.points),
  needsCleaning: () => { act('no', 0.4); tone(150, 0.1); toast('Prima pulisci qui'); },
  enter: () => { tone(1320, 0.12, 'sine', 0.07); tone(1056, 0.18, 'sine', 0.07, 1056, 0.12); }, // campanella
  order: () => meow(1 + Math.random() * 0.5),
  expired: () => { meow(0.6); toast('Un gattino non poteva più aspettare. Tornerà!'); },
  nobody: () => { act('no', 0.4); tone(150, 0.1); toast('Qui non c\'è nessun gattino da servire'); },
  wrong: () => { act('no', 0.4); tone(150, 0.2); toast('Il gattino non ha chiesto questo'); },
  served: (e) => { act('happy', 0.7); [660, 880, 1320].forEach((f, i) => tone(f, 0.12, 'triangle', 0.13, f, i * 0.09)); meow(1.6, 0.25); puff(e.customer.x, 1.3, e.customer.z, '#e8706a', 8); },
  thanks: (e) => { meow(1.4); puff(e.customer.x, 1.5, e.customer.z, '#e8706a', 5); },
  closing: () => { tone(660, 0.3, 'sine', 0.08); toast('Si chiude! Finisci con calma gli ultimi clienti', 3500); },
  over: () => { [660, 520, 390].forEach((f, i) => tone(f, 0.25, 'triangle', 0.13, f, i * 0.2)); finish(); },
};

// I pulsanti dicono cosa fanno adesso, e quello giallo mostra cosa hai in mano.
function setButton(id, text, icon = null) {
  const el = $(id), key = text + (icon ?? '').length;
  if (el.dataset.key === key) return;
  el.dataset.key = key;
  el.innerHTML = (icon ? `<img src="${icon}" alt="">` : '') + text;
}
function iconOf(item) { return icons[signature(item)] ??= snapshot(itemModel(item)); }

function hud() {
  $('time').firstChild.style.transform = `scaleX(${1 - game.time / game.plan.time})`;
  $('score').lastChild.textContent = shown;
  const c = game.chef, t = game.target();
  const look = c.held ? iconOf(c.held) : null;
  setButton('grab', !c.held ? 'Prendi' : t?.kind === 'D' || t?.kind === 'A' ? 'Servi' : 'RH'.includes(t?.kind ?? '-') ? 'Aggiungi' : t?.kind === 'X' ? 'Butta' : 'Posa', look);
  $('orders').classList.toggle('see-through', c.z < game.barZ - 0.5); // barista in sala, dietro ai fumetti
  setButton('act', t?.kind === 'C' && t.item?.state === 'raw' && !c.held ? 'Taglia' : t?.dirty.length ? 'Pulisci' : 'Scatta');

  const box = $('orders'), waiting = game.customers.filter((c) => c.state === 'waiting');
  for (const el of [...box.children]) if (!waiting.some((c) => c.id === +el.dataset.id)) el.remove();
  for (const c of waiting) {
    let el = box.querySelector(`[data-id="${c.id}"]`);
    if (!el) { el = document.createElement('div'); el.className = `bubble${c.spot.table ? ' small' : ''}${c.wants.length > 1 ? ' two' : ''}`; el.dataset.id = c.id; box.append(el); }
    const wants = c.wants.join();
    if (el.dataset.wants !== wants) {
      el.dataset.wants = wants;
      el.innerHTML = `${c.wants.map((k) => `<img src="${icons[k]}" alt="${RECIPES[k].name}">`).join('')}<div class="bar"><i></i></div>`;
    }
    el.lastChild.firstChild.style.transform = `scaleX(${Math.min(1, 2 * c.left / c.total)})`;
    el.classList.toggle('slow', c.left / c.total < 0.5); // la barra compare solo quando il prezzo comincia a scendere
    el.classList.toggle('late', c.left / c.total < 0.2);
  }
}

// ---------- menu ----------
const coins = (n) => `<span class="coins"><b class="coin"></b>${n}</span>`;

function setMode(m, html = '') {
  mode = m;
  $('hud').hidden = m !== 'play';
  $('menu').hidden = m === 'play';
  $('menu').className = { cat: 'editor', decor: 'editor' }[m] ?? m;
  $('menu').innerHTML = html;
  releaseInput();
}
function menu() {
  load();
  setMode('menu', `<header><h1>Miao Bar</h1>${coins(cafe.coins)}</header><div class="row">
    <button class="go" data-play>Apri il bar<small>Giorno ${cafe.day}</small></button>
    <button class="go alt${affordable() ? ' new' : ''}" data-tree>Migliora</button><button class="go alt" data-decor>Arreda</button><button class="go alt" data-book>Ricette</button><button class="go alt" data-cat>Il mio gattino</button></div>
    <small class="version">Versione 1.${VERSION}</small>`);
}
const affordable = () => Object.keys(UPGRADES).some((id) => canBuy(cafe, id));

// ---------- albero dei miglioramenti ----------
let chosen = null;
function tree() {
  chosen ??= Object.keys(UPGRADES).find((id) => canBuy(cafe, id)) ?? 'sardine';
  const node = (id) => {
    const u = UPGRADES[id], first = missingFor(cafe, id), state = cafe.owned.includes(id) ? 'owned' : first ? 'locked' : canBuy(cafe, id) ? 'ready' : 'poor';
    return `<button class="node ${state}${id === chosen ? ' on' : ''}" data-node="${id}"><img src="${icons[id]}" alt=""><span>${u.name}${state === 'owned' ? '<em>Comprato</em>' : coins(u.cost)}</span></button>`;
  };
  const u = UPGRADES[chosen], first = missingFor(cafe, chosen), owned = cafe.owned.includes(chosen);
  const why = owned ? 'Ce l\'hai già' : first ? `Prima serve: ${UPGRADES[first].name}` : cafe.coins < u.cost ? `Ti mancano ${u.cost - cafe.coins} monete` : '';
  setMode('tree', `<header><h2>Migliora il bar</h2>${coins(cafe.coins)}<button class="go alt" data-menu>Indietro</button></header>
    <div id="tree"><svg viewBox="0 0 100 100" preserveAspectRatio="none">${[12.5, 37.5, 62.5, 87.5].map((y) => `<path d="M0,50 C70,50 30,${y} 100,${y}"/>`).join('')}</svg>
    <div id="branches">${Object.values(BRANCHES).map((b) => `<div class="branch"><strong>${b.name}</strong>${[0, 1, 2, 3].map((i) => (b.items[i] ? node(b.items[i]) : '<span class="gap"></span>')).join('')}</div>`).join('')}</div></div>
    <footer><p><b>${u.name}</b> ${u.text}</p>${why ? `<em>${why}</em>` : `<button class="go" data-buy="${chosen}">Compra ${coins(u.cost)}</button>`}</footer>`);
}

// ---------- libro delle ricette ----------
let page = 'latte', bookFrom = 'menu';
function book(open = page) {
  if (mode !== 'book') bookFrom = mode; // si apre dal menu o durante la giornata, che intanto si ferma
  const { drinks, foods } = game.plan, known = [...drinks, ...foods];
  page = known.includes(open) ? open : 'latte';
  const rec = RECIPES[page];
  $('book').classList.remove('new');
  setMode('book', `<div id="pages"><div class="left"><h2>Ricette</h2>${Object.entries(RECIPES).map(([k, x]) => (known.includes(k)
    ? `<button data-page="${k}" class="${k === page ? 'on' : ''}"><img src="${icons[k]}" alt="">${x.name}</button>` : '<button disabled><i>?</i>Da scoprire</button>')).join('')}</div>
    <div class="right"><header><h2>${rec.name}</h2><button class="go" data-shut>Chiudi</button></header>
    <div class="dish"><img src="${icons[page]}" alt=""><p>${coins(rec.points)}<br>Si serve ${rec.needs ? 'ai tavolini' : 'al bancone'}</p></div>
    <ol>${rec.steps.map(([icon, text]) => `<li><img src="${icons[icon]}" alt="">${text}</li>`).join('')}</ol></div></div>`);
}
function shutBook() { if (bookFrom === 'menu') menu(); else setMode('play'); }

// ---------- arredi ----------
function decorate() {
  load();
  setMode('decor', `<div id="panel"><header><h2>Arreda</h2>${coins(cafe.coins)}<button class="go" data-menu>Fatto!</button></header><div id="choices">
    ${Object.entries(STYLES).map(([k, s]) => `<div class="pick"><span>${s.label}</span><div>${s.colors.map((c) => `<button class="dot${cafe.style[k] === c ? ' on' : ''}" data-style="${k}" data-value="${c}" style="background:${c}" aria-label="${s.label} ${c}"></button>`).join('')}</div></div>`).join('')}
    <div class="pick"><span>Oggetti</span><div>${Object.entries(DECOR).map(([k, d]) => { const own = cafe.decor.includes(k); return `<button class="chip${own ? ' on' : ''}" data-object="${k}" ${own || cafe.coins < d.cost ? 'disabled' : ''}>${d.name} ${own ? '' : coins(d.cost)}</button>`; }).join('')}</div></div>
    <p>I colori sono gratis. Ogni due oggetti, i clienti lasciano una moneta in più.</p></div></div>`);
  resize();
}

// ---------- il mio gattino ----------
const studio = new THREE.Scene(), studioCam = new THREE.PerspectiveCamera(30, 1, 0.1, 30);
studio.background = new THREE.Color('#f3c9a5');
lights(studio);
box(studio, 2.2, 0.2, 2.2, '#e0a87c', 0, -0.1, 0);
let model, turn = 0.35, drag = null, moodTime = 0;
function dress() {
  model?.group.removeFromParent(); model?.dispose();
  model = catModel(myLook);
  studio.add(model.group);
  moodTime = 0.9;
}
function drawStudio(dt) {
  if (!drag) turn += (0.35 - turn) * Math.min(1, dt * 2);
  animate(model, { x: 0, z: 0, dx: Math.sin(turn), dz: Math.cos(turn) }, false, dt);
  moodTime -= dt;
  const hop = moodTime > 0;
  if (hop) { const up = Math.abs(Math.sin(moodTime * 7)); model.group.position.y += up * 0.15; model.legs.forEach((l, i) => { l.rotation.x = (i ? 0.4 : -0.4) * up; }); }
  for (const i of [0, 1]) {
    if (hop) moveHand(model, i, (i ? 1 : -1) * 0.38, 1.05, 0.12, Math.min(1, dt * 14));
    else if (i && clock % 6 < 1.5) moveHand(model, 1, 0.42 + Math.sin(clock * 14) * 0.08, 1.1, 0.12, Math.min(1, dt * 14));
    else relaxed(model, i, 0, Math.min(1, dt * 14));
  }
  const w = innerWidth, h = innerHeight;
  studioCam.aspect = w / h;
  studioCam.position.set(0, 1.4, 4.5); studioCam.lookAt(0, 0.82, 0);
  studioCam.setViewOffset(w, h, w * 0.27, 0, w, h); // il gattino a sinistra, le scelte a destra
  renderer.render(studio, studioCam);
}
function editor() {
  setMode('cat', `<div id="panel"><header><h2>Il tuo gattino</h2><button class="go alt" data-random>A caso</button><button class="go" data-done>Fatto!</button></header><div id="choices"></div></div>`);
  choices();
  dress();
}
function choices() {
  $('choices').innerHTML = Object.entries(CHOICES).map(([k, c]) => `<div class="pick"><span>${c.label}</span><div>${(c.colors ?? Object.keys(c.names)).map((v) =>
    `<button data-set="${k}" data-value="${v}" class="${c.colors ? 'dot' : 'chip'}${myLook[k] === v ? ' on' : ''}" ${c.colors ? `style="background:${v}" aria-label="${c.label} ${v}"` : ''}>${c.colors ? '' : (c.swatch ? `<i style="background:linear-gradient(120deg,${c.swatch(v)[0]} 55%,${c.swatch(v)[1]} 55%)"></i>` : '') + c.names[v]}</button>`).join('')}</div></div>`).join('');
}
$('menu').addEventListener('pointerdown', (e) => { if (mode === 'cat' && !e.target.closest('#panel')) drag = { id: e.pointerId, x: e.clientX, turn }; });
addEventListener('pointermove', (e) => { if (drag?.id === e.pointerId) turn = drag.turn + (e.clientX - drag.x) * 0.012; });
for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, (e) => { if (drag?.id === e.pointerId) drag = null; });

// ---------- la giornata ----------
let hints = [];
function play() {
  load();
  setMode('play');
  hints = cafe.day === 1 ? ['Riempi una ciotolina di latte e portala al gattino seduto al bancone!'] : cafe.news.map((id) => UPGRADES[id].hint).filter(Boolean);
  const learnt = cafe.news.find((id) => RECIPES[id]) ?? (cafe.news.includes('montalatte') ? 'cappuccino' : null);
  if (learnt) page = learnt; // il libro si apre sulla ricetta nuova
  $('book').classList.toggle('new', !!learnt || cafe.day === 1);
  cafe.news = [];
  store();
  $('day').textContent = `Giorno ${cafe.day}`;
  hints.forEach((h, i) => setTimeout((g) => { if (game === g && mode === 'play') toast(h, 5000); }, i * 5600, game));
}
function pause() {
  if (mode !== 'play') return;
  setMode('pause', '<h1>Pausa</h1><div class="row"><button class="go" data-resume>Continua</button><button class="go alt" data-close>Chiudi per oggi</button></div>');
}
// Si chiude tenendo tutto l'incasso, anche se si finisce prima.
function finish() {
  if (!game.over) game.closeNow();
  for (const el of document.querySelectorAll('.flying, .gain')) el.remove();
  const { coins: earned, happy, missed } = game;
  cafe.coins += earned;
  cafe.day++;
  store();
  setMode('over', `<h1>Giornata finita!</h1><div class="earned">${coins(`+${earned}`)}</div><div>${happy === 1 ? 'Un gattino felice' : `${happy} gattini felici`}${missed ? ` · ${missed} non ${missed === 1 ? 'ha' : 'hanno'} potuto aspettare` : ''}<br>In cassa: ${cafe.coins} monete</div>
    <div class="row"><button class="go${affordable() ? '' : ' alt'}" data-tree>Migliora il bar</button><button class="go alt" data-decor>Arreda</button><button class="go alt" data-menu>Torna al bar</button></div>`);
}
$('menu').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b || b.disabled) return;
  if ('play' in b.dataset) play();
  else if ('close' in b.dataset) finish();
  else if ('book' in b.dataset) book();
  else if (b.dataset.page) { tone(520, 0.06, 'triangle', 0.08, 640); book(b.dataset.page); }
  else if ('shut' in b.dataset) shutBook();
  else if ('tree' in b.dataset) { chosen = null; tree(); }
  else if (b.dataset.node) { chosen = b.dataset.node; tone(620, 0.05, 'triangle', 0.08); tree(); }
  else if (b.dataset.buy) { if (buy(cafe, b.dataset.buy)) { store(); [660, 880, 1100, 1320].forEach((f, i) => tone(f, 0.12, 'triangle', 0.12, f, i * 0.08)); } tree(); }
  else if ('decor' in b.dataset) decorate();
  else if (b.dataset.style || b.dataset.object) {
    if (b.dataset.style) cafe.style[b.dataset.style] = b.dataset.value; else buyDecor(cafe, b.dataset.object);
    store(); tone(700, 0.08, 'triangle', 0.1, 900);
    const top = $('choices').scrollTop; decorate(); $('choices').scrollTop = top;
  }
  else if ('resume' in b.dataset) setMode('play');
  else if ('cat' in b.dataset) editor();
  else if (b.dataset.set || 'random' in b.dataset) {
    myLook = b.dataset.set ? { ...myLook, [b.dataset.set]: b.dataset.value } : randomLook();
    if (b.dataset.value === 'siamese') myLook.eyes = '#4a8fd0'; // si può sempre cambiare dopo
    tone(620, 0.06, 'triangle', 0.1, 780);
    const top = $('choices').scrollTop; choices(); $('choices').scrollTop = top;
    dress();
  } else if ('done' in b.dataset) { write(LOOK, myLook); meow(1.3); menu(); }
  else menu();
});
$('pause').addEventListener('click', pause);
$('book').addEventListener('click', () => { if (mode === 'play') book(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
// Chiamata dal tasto Indietro di Android: true = gestito dal gioco.
window.onAndroidBack = () => { if (mode === 'menu') return false; if (mode === 'play') pause(); else if (mode === 'pause') setMode('play'); else if (mode === 'book') shutBook(); else menu(); return true; };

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
load();
if (read(LOOK)?.coat) menu(); else editor(); // la prima volta si crea il gattino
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
window.__bar = { cafe, get game() { return game; }, play, menu, tree, decorate, book, finish };
