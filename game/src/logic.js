// Regole del gioco, senza grafica.
import { RECIPES } from './levels.js';

export const CHOP_TIME = 1.8, COOK_TIME = 7, BURN_TIME = 8;
const SPEED = 3.7, DASH_SPEED = 9, DASH_TIME = 0.16, DASH_WAIT = 0.6, RADIUS = 0.32;
const MAX_ORDERS = 4;
const CRATES = { L: 'lettuce', T: 'tomato', M: 'meat', B: 'bun' };

const isPlate = (i) => i?.type === 'plate';
const canChop = (i) => !!i && !isPlate(i) && i.type !== 'bun' && i.state === 'raw';
const canCook = (i) => i?.type === 'meat' && i.state === 'chopped';
export const platable = (i) => !!i && !isPlate(i) && (
  i.type === 'bun' || (i.type === 'meat' ? i.state === 'cooked' : i.state === 'chopped'));

export class Game {
  constructor(level, random = Math.random) {
    this.level = level;
    this.random = random;
    this.tiles = [];
    this.w = level.map[0].length;
    this.h = level.map.length;
    level.map.forEach((row, z) => [...row].forEach((kind, x) => {
      if (kind === '1') { this.chef = { x, z, dx: 0, dz: 1, held: null, moving: false, chopping: false, dash: 0, dashWait: 0 }; kind = '.'; }
      this.tiles.push({ kind, x, z, item: null, progress: 0 });
    }));
    this.time = level.time;
    this.score = 0;
    this.delivered = 0;
    this.failed = 0;
    this.orders = [];
    this.nextOrder = 0;
    this.orderId = 0;
    this.over = false;
    this.events = [];
  }

  tile(x, z) { return x < 0 || z < 0 || x >= this.w || z >= this.h ? null : this.tiles[z * this.w + x]; }
  solid(x, z) { const t = this.tile(x, z); return !t || t.kind !== '.'; }
  emit(type, data = {}) { this.events.push({ type, ...data }); }

  // Il banco davanti allo chef, tollerante sugli angoli.
  target() {
    const c = this.chef;
    let best = null, bestScore = 0.45;
    const cx = Math.round(c.x), cz = Math.round(c.z);
    for (let z = cz - 1; z <= cz + 1; z++) for (let x = cx - 1; x <= cx + 1; x++) {
      const t = this.tile(x, z);
      if (!t || t.kind === '.') continue;
      const ox = x - c.x, oz = z - c.z, d = Math.hypot(ox, oz);
      if (d > 1.35) continue;
      const s = (ox * c.dx + oz * c.dz) / d - (d - 0.8) * 0.5;
      if (s > bestScore) { bestScore = s; best = t; }
    }
    return best;
  }

  update(dt, mx = 0, mz = 0) {
    if (this.over) return;
    this.move(dt, mx, mz);
    this.work(dt);
    this.updateOrders(dt);
    this.time -= dt;
    if (this.time <= 0) { this.time = 0; this.over = true; this.emit('over'); }
  }

  move(dt, mx, mz) {
    const c = this.chef, len = Math.hypot(mx, mz);
    c.moving = len > 0.15;
    c.dash = Math.max(0, c.dash - dt);
    c.dashWait = Math.max(0, c.dashWait - dt);
    if (c.moving) { c.dx = mx / len; c.dz = mz / len; c.chopping = false; }
    let v = c.moving ? SPEED * Math.min(1, len) : 0;
    if (c.dash > 0) v = DASH_SPEED;
    if (!v) return;
    c.x += c.dx * v * dt;
    c.z += c.dz * v * dt;
    const cx = Math.round(c.x), cz = Math.round(c.z);
    // Prima i lati, poi gli angoli: così si scivola lungo i banconi.
    for (const [ox, oz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      if (!this.solid(cx + ox, cz + oz)) continue;
      const nx = Math.max(cx + ox - 0.5, Math.min(c.x, cx + ox + 0.5));
      const nz = Math.max(cz + oz - 0.5, Math.min(c.z, cz + oz + 0.5));
      const px = c.x - nx, pz = c.z - nz, d = Math.hypot(px, pz);
      if (d > 0 && d < RADIUS) { c.x = nx + px / d * RADIUS; c.z = nz + pz / d * RADIUS; }
    }
  }

  work(dt) {
    const c = this.chef;
    if (c.chopping) {
      const t = this.target();
      if (t?.kind !== 'C' || !canChop(t.item)) c.chopping = false;
      else {
        const before = t.progress;
        t.progress += dt / CHOP_TIME;
        if (Math.floor(before * 7) !== Math.floor(t.progress * 7)) this.emit('chop', { tile: t });
        if (t.progress >= 1) { t.item.state = 'chopped'; t.progress = 0; c.chopping = false; this.emit('ready', { tile: t }); }
      }
    }
    for (const t of this.tiles) {
      if (t.kind !== 'S' || !t.item || t.item.state === 'burnt') continue;
      const cooked = t.item.state === 'cooked';
      t.progress += dt / (cooked ? BURN_TIME : COOK_TIME);
      if (t.progress >= 1) {
        t.item.state = cooked ? 'burnt' : 'cooked';
        t.progress = 0;
        this.emit(cooked ? 'burnt' : 'ready', { tile: t });
      }
    }
  }

  updateOrders(dt) {
    for (const o of this.orders) o.left -= dt;
    for (const o of this.orders.filter((o) => o.left <= 0)) {
      this.score = Math.max(0, this.score - 10);
      this.failed++;
      this.emit('expired', { order: o });
    }
    this.orders = this.orders.filter((o) => o.left > 0);
    this.nextOrder -= dt;
    if (this.orders.length < MAX_ORDERS && (this.nextOrder <= 0 || !this.orders.length)) {
      const list = this.level.recipes;
      const recipe = list[Math.floor(this.random() * list.length)];
      this.orders.push({ id: ++this.orderId, recipe, left: this.level.patience, total: this.level.patience });
      this.nextOrder = this.level.orderEvery;
      this.emit('order');
    }
  }

  // Tasto principale: prendi / posa.
  grab() {
    const c = this.chef, t = this.target();
    if (this.over || !t) return;
    c.chopping = false;
    if (t.kind === 'D') return this.deliver();
    if (t.kind === 'X') {
      if (isPlate(c.held) && c.held.contents.length) c.held.contents = [];
      else if (c.held) c.held = null;
      else return;
      return this.emit('trash');
    }
    // Un piatto in mano prende l'ingrediente, e viceversa.
    if (isPlate(c.held) && t.item && this.addTo(c.held, t.item)) { t.item = null; t.progress = 0; return this.emit('pick'); }
    if (isPlate(t.item) && c.held && this.addTo(t.item, c.held)) { c.held = null; return this.emit('drop'); }
    if (c.held) {
      if (t.item || !this.accepts(t, c.held)) return this.emit('no');
      t.item = c.held;
      t.progress = 0;
      c.held = null;
      return this.emit('drop');
    }
    if (t.item) { c.held = t.item; t.item = null; t.progress = 0; } 
    else if (CRATES[t.kind]) c.held = { type: CRATES[t.kind], state: 'raw' };
    else if (t.kind === 'P') c.held = { type: 'plate', contents: [] };
    else return;
    this.emit('pick');
  }

  // Tasto secondario: taglia se c'è qualcosa da tagliare, altrimenti scatta.
  action() {
    const c = this.chef, t = this.target();
    if (this.over) return;
    if (t?.kind === 'C' && canChop(t.item) && !c.held) { c.chopping = true; return; }
    if (c.dashWait <= 0) { c.dash = DASH_TIME; c.dashWait = DASH_WAIT; c.chopping = false; this.emit('dash'); }
  }

  accepts(t, item) {
    if (t.kind === 'S') return canCook(item);
    if (t.kind === 'C') return !isPlate(item);
    return t.kind === '#';
  }

  addTo(plate, item) {
    if (!platable(item) || plate.contents.includes(item.type)) return false;
    plate.contents.push(item.type);
    return true;
  }

  deliver() {
    const c = this.chef;
    if (!isPlate(c.held)) return this.emit('no');
    const got = [...c.held.contents].sort().join();
    const i = this.orders.findIndex((o) => [...RECIPES[o.recipe].needs].sort().join() === got);
    if (i < 0) return this.emit('wrong');
    const [o] = this.orders.splice(i, 1);
    const points = RECIPES[o.recipe].points + Math.ceil(10 * o.left / o.total);
    this.score += points;
    this.delivered++;
    c.held = null;
    this.emit('delivered', { points });
  }

  stars() { return this.level.stars.filter((s) => this.score >= s).length; }
}
